import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type { orderCreateSchema } from "@/lib/validation/order";
import type { z } from "zod";
import { normalizePhone } from "@/lib/services/customer.service";
import { scheduleUrgentOrderReminder } from "@/lib/services/urgent-reminder.service";
import { dispatchOrderCreatedNotifications } from "@/lib/services/communications.service";
import { createPresignedDownloadUrl, isR2Configured } from "@/lib/storage/r2";

async function generateOrderNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CC-${year}-`;
  const count = await db.order.count({
    where: { orderNumber: { startsWith: prefix } },
  });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

async function generateInvoiceNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CC-INV-${year}-`;
  const count = await db.invoice.count({
    where: { invoiceNumber: { startsWith: prefix } },
  });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

export interface OrderListStats {
  confirmedCount: number;
  draftCount: number;
  urgentCount: number;
  nextDueDate: string | null;
  awaitingCount: number;
  awaitingVolume: number;
  totalVolume: number;
  totalGarments: number;
}

export async function listOrders(params: {
  search?: string;
  status?: string;
  source?: string;
  urgentOnly?: boolean;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const q = params.search?.trim() ?? "";
  const twoDaysFromNow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);

  const urgentCondition: Prisma.OrderWhereInput = {
    status: { notIn: ["SHIPPED", "DELIVERED", "CANCELLED"] },
    OR: [
      { isUrgent: true },
      { customLabel: { equals: "top urgent", mode: "insensitive" } },
      { expectedDeliveryDate: { lte: twoDaysFromNow } },
    ],
  };

  const where: Prisma.OrderWhereInput = {
    AND: [
      params.status && params.status !== "all"
        ? { status: params.status as Prisma.EnumOrderStatusFilter }
        : { status: { not: "DRAFT" } },
      params.source && params.source !== "all"
        ? { source: params.source as Prisma.EnumOrderSourceFilter }
        : {},
      params.urgentOnly ? urgentCondition : {},
      q
        ? {
            OR: [
              { orderNumber: { contains: q, mode: "insensitive" } },
              {
                customer: {
                  fullName: { contains: q, mode: "insensitive" },
                },
              },
              {
                customer: {
                  phone: { contains: q, mode: "insensitive" },
                },
              },
            ],
          }
        : {},
    ],
  };

  const [total, items, allMatching] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { orderedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        shippingAddress: { select: { emirate: true, country: true } },
        items: { select: { id: true, titleSnapshot: true, quantity: true } },
      },
    }),
    db.order.findMany({
      where,
      select: {
        status: true,
        paymentStatus: true,
        totalAmount: true,
        isUrgent: true,
        customLabel: true,
        expectedDeliveryDate: true,
        items: { select: { quantity: true } },
      },
    }),
  ]);

  let confirmedCount = 0;
  let draftCount = 0;
  let urgentCount = 0;
  let nextDueMs: number | null = null;
  let awaitingCount = 0;
  let awaitingVolume = 0;
  let totalVolume = 0;
  let totalGarments = 0;

  for (const row of allMatching) {
    const amt = Number(row.totalAmount);
    totalVolume += amt;
    totalGarments += row.items.reduce((s, i) => s + i.quantity, 0);
    if (row.status === "CONFIRMED") confirmedCount += 1;
    if (row.status === "DRAFT") draftCount += 1;
    if (row.paymentStatus !== "PAID" && row.status !== "CANCELLED") {
      awaitingCount += 1;
      awaitingVolume += amt;
    }
    const isClosed =
      row.status === "SHIPPED" ||
      row.status === "DELIVERED" ||
      row.status === "CANCELLED";
    if (!isClosed) {
      const dueMs = row.expectedDeliveryDate?.getTime() ?? null;
      const isUrgentMatch =
        row.isUrgent ||
        row.customLabel?.trim().toLowerCase() === "top urgent" ||
        (dueMs !== null && dueMs <= twoDaysFromNow.getTime());
      if (isUrgentMatch) {
        urgentCount += 1;
        if (dueMs !== null && (nextDueMs === null || dueMs < nextDueMs)) {
          nextDueMs = dueMs;
        }
      }
    }
  }

  const stats: OrderListStats = {
    confirmedCount,
    draftCount,
    urgentCount,
    nextDueDate: nextDueMs !== null ? new Date(nextDueMs).toISOString() : null,
    awaitingCount,
    awaitingVolume: Number(awaitingVolume.toFixed(2)),
    totalVolume: Number(totalVolume.toFixed(2)),
    totalGarments,
  };

  return {
    items: items.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerId: o.customer.id,
      customerName: o.customer.fullName,
      customerPhone: o.customer.phone,
      emirate: o.shippingAddress?.emirate ?? "UAE",
      status: o.status,
      paymentStatus: o.paymentStatus,
      source: o.source,
      totalAmount: Number(o.totalAmount),
      currency: o.currency,
      isUrgent: o.isUrgent,
      expectedDeliveryDate: o.expectedDeliveryDate?.toISOString() ?? null,
      customLabel: o.customLabel,
      itemsCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
      itemsPreview: o.items
        .map((i) => `${i.titleSnapshot} ×${i.quantity}`)
        .join(", "),
      orderedAt: o.orderedAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    stats,
  };
}

export async function getOrderById(id: string) {
  const [order, auditLogs] = await Promise.all([
    db.order.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            customerCode: true,
            fullName: true,
            phone: true,
            whatsapp: true,
            email: true,
          },
        },
        shippingAddress: true,
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            product: {
              select: {
                images: {
                  orderBy: { position: "asc" },
                  select: { url: true, altText: true },
                },
              },
            },
          },
        },
        payments: { orderBy: { createdAt: "desc" } },
        deliveries: { orderBy: { createdAt: "desc" } },
        invoices: { orderBy: { issuedAt: "desc" } },
        cancellations: { orderBy: { cancelledAt: "desc" } },
      },
    }),
    db.auditLog.findMany({
      where: { entity: "Order", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  if (!order) return null;

  const paidAmount = Number(
    order.payments
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + Number(p.amount), 0)
      .toFixed(2)
  );
  const totalAmountNum = Number(order.totalAmount);
  const pendingAmount = Math.max(
    0,
    Number((totalAmountNum - paidAmount).toFixed(2))
  );

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    source: order.source,
    currency: order.currency,
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
    vatAmount: Number(order.vatAmount),
    shippingFee: Number(order.shippingFee),
    totalAmount: totalAmountNum,
    paidAmount,
    pendingAmount,
    tailoringNotes: order.tailoringNotes,
    internalNotes: order.internalNotes,
    isUrgent: order.isUrgent,
    expectedDeliveryDate: order.expectedDeliveryDate?.toISOString() ?? null,
    customLabel: order.customLabel,
    orderedAt: order.orderedAt.toISOString(),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    customer: order.customer,
    shippingAddress: order.shippingAddress,
    items: order.items.map((item) => {
      const images = item.product?.images ?? [];
      const colorLower = item.colorSnapshot?.trim().toLowerCase() ?? "";
      const imageUrl =
        (colorLower
          ? images.find((img) =>
              img.altText?.toLowerCase().includes(colorLower)
            )?.url
          : null) ??
        images[0]?.url ??
        null;

      return {
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        imageUrl,
        titleSnapshot: item.titleSnapshot,
        skuSnapshot: item.skuSnapshot,
        sizeSnapshot: item.sizeSnapshot,
        colorSnapshot: item.colorSnapshot,
        customMeasure: item.customMeasure as Record<string, string> | null,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
      };
    }),
    payments: order.payments.map((p) => ({
      id: p.id,
      method: p.method,
      status: p.status,
      amount: Number(p.amount),
      paidAt: p.paidAt?.toISOString() ?? null,
    })),
    deliveries: order.deliveries.map((d) => ({
      id: d.id,
      courierName: d.courierName,
      trackingNumber: d.trackingNumber,
      status: d.status,
      dispatchedAt: d.dispatchedAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
    })),
    invoices: order.invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      subtotal: Number(inv.subtotal),
      vatAmount: Number(inv.vatAmount),
      totalAmount: Number(inv.totalAmount),
      currency: inv.currency,
      issuedAt: inv.issuedAt.toISOString(),
    })),
    cancellations: order.cancellations.map((c) => ({
      id: c.id,
      reason: c.reason,
      cancelledAt: c.cancelledAt.toISOString(),
    })),
    timeline: await (async () => {
      type TimelineTone = "default" | "success" | "warning" | "gold";
      const events: {
        id: string;
        logId?: string;
        rawNote?: string;
        editable?: boolean;
        title: string;
        detail?: string;
        link?: string;
        attachmentUrl?: string;
        attachmentName?: string;
        attachmentMime?: string;
        tone: TimelineTone;
        at: string;
      }[] = [];

      for (const p of order.payments) {
        events.push({
          id: `pay-${p.id}`,
          title:
            p.status === "PAID"
              ? `Payment received · AED ${Number(p.amount).toFixed(2)}`
              : `Payment ${p.status.toLowerCase()} · AED ${Number(p.amount).toFixed(2)}`,
          detail: `${p.method}${p.reference ? ` · Ref: ${p.reference}` : ""}`,
          tone: p.status === "PAID" ? "success" : "warning",
          at: (p.paidAt ?? p.createdAt).toISOString(),
        });
      }

      for (const d of order.deliveries) {
        events.push({
          id: `del-${d.id}`,
          title: `Fulfilled via ${d.courierName}`,
          detail: d.trackingNumber
            ? `Tracking: ${d.trackingNumber}`
            : d.notes ?? undefined,
          tone: "gold",
          at: (d.dispatchedAt ?? d.createdAt).toISOString(),
        });
        if (d.deliveredAt) {
          events.push({
            id: `del-delivered-${d.id}`,
            title: `Delivered via ${d.courierName}`,
            detail: d.trackingNumber
              ? `Tracking: ${d.trackingNumber}`
              : undefined,
            tone: "success",
            at: d.deliveredAt.toISOString(),
          });
        }
      }

      for (const inv of order.invoices) {
        events.push({
          id: `inv-${inv.id}`,
          title: `Tax Invoice ${inv.invoiceNumber} generated`,
          detail: `Total: ${inv.currency} ${Number(inv.totalAmount).toFixed(2)}`,
          tone: "default",
          at: inv.issuedAt.toISOString(),
        });
      }

      for (const c of order.cancellations) {
        events.push({
          id: `can-${c.id}`,
          title: "Order cancelled",
          detail: c.reason,
          tone: "warning",
          at: c.cancelledAt.toISOString(),
        });
      }

      for (const log of auditLogs) {
        const meta = (log.metadata ?? {}) as Record<string, unknown>;
        const byUser =
          typeof meta.authorName === "string" && meta.authorName
            ? ` · by ${meta.authorName}`
            : typeof meta.author === "string" && meta.author
              ? ` · by ${meta.author}`
              : "";
        if (log.action === "order.paymob_link_created") {
          events.push({
            id: `aud-${log.id}`,
            title: `Paymob payment link created${byUser}`,
            detail:
              typeof meta.amountAed === "number"
                ? `Amount: AED ${meta.amountAed.toFixed(2)}`
                : undefined,
            link:
              typeof meta.checkoutUrl === "string"
                ? meta.checkoutUrl
                : undefined,
            tone: "gold",
            at: log.createdAt.toISOString(),
          });
        } else if (log.action === "order.items_updated") {
          events.push({
            id: `aud-${log.id}`,
            title: `Order items & pricing updated${byUser}`,
            detail:
              typeof meta.totalAmount === "number"
                ? `New Total: AED ${meta.totalAmount.toFixed(2)}`
                : undefined,
            tone: "default",
            at: log.createdAt.toISOString(),
          });
        } else if (log.action === "order.details_updated") {
          events.push({
            id: `aud-${log.id}`,
            title: `Priority, delivery date or label updated${byUser}`,
            detail: meta.customLabel
              ? `Label: ${String(meta.customLabel)}`
              : undefined,
            tone: "default",
            at: log.createdAt.toISOString(),
          });
        } else if (log.action === "order.status_updated") {
          const statusLabel = String(meta.status ?? "").replace(/_/g, " ");
          events.push({
            id: `aud-${log.id}`,
            title: `Order status changed to ${statusLabel || "Updated"}${byUser}`,
            tone: meta.status === "DELIVERED" ? "success" : "default",
            at: log.createdAt.toISOString(),
          });
        } else if (log.action === "order.delivery_updated") {
          const statusLabel = String(meta.status ?? "").replace(/_/g, " ");
          const courier =
            typeof meta.courierName === "string" ? meta.courierName : "";
          const tracking =
            typeof meta.trackingNumber === "string" && meta.trackingNumber
              ? `Tracking: ${meta.trackingNumber}`
              : undefined;
          events.push({
            id: `aud-${log.id}`,
            title: `Shipment updated to ${statusLabel || "Updated"}${courier ? ` (${courier})` : ""}${byUser}`,
            detail: tracking,
            tone: meta.status === "DELIVERED" ? "success" : "gold",
            at: log.createdAt.toISOString(),
          });
        } else if (log.action === "order.timeline_note") {
          const r2Key =
            typeof meta.r2Key === "string" ? meta.r2Key : null;
          let attachmentUrl: string | undefined;
          if (r2Key && isR2Configured()) {
            try {
              attachmentUrl = await createPresignedDownloadUrl({
                key: r2Key,
                expiresInSeconds: 300,
              });
            } catch {
              attachmentUrl = undefined;
            }
          }
          const noteText =
            typeof meta.note === "string" && meta.note.trim()
              ? meta.note.trim()
              : undefined;
          const fileName =
            typeof meta.fileName === "string" ? meta.fileName : undefined;
          const mimeType =
            typeof meta.mimeType === "string" ? meta.mimeType : undefined;

          const editedSuffix =
            typeof meta.editedAt === "string" ? " (edited)" : "";
          events.push({
            id: `aud-${log.id}`,
            logId: log.id,
            rawNote: noteText ?? "",
            editable: true,
            title: `${noteText ?? `Attachment added: ${fileName ?? "File"}`}${byUser}${editedSuffix}`,
            detail: noteText && fileName ? `Attachment: ${fileName}` : undefined,
            attachmentUrl,
            attachmentName: fileName,
            attachmentMime: mimeType,
            tone: "default",
            at: log.createdAt.toISOString(),
          });
        } else {
          // Catch-all so every order audit log appears in the timeline even after fulfillment
          const cleanAction = log.action
            .replace(/^order\./, "")
            .replace(/[._]/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());
          const detailParts: string[] = [];
          if (typeof meta.status === "string" && meta.status) {
            detailParts.push(`Status: ${meta.status.replace(/_/g, " ")}`);
          }
          if (typeof meta.reason === "string" && meta.reason) {
            detailParts.push(meta.reason);
          }
          if (typeof meta.totalAmount === "number") {
            detailParts.push(`Total: AED ${meta.totalAmount.toFixed(2)}`);
          }
          events.push({
            id: `aud-${log.id}`,
            title: `${cleanAction}${byUser}`,
            detail: detailParts.length > 0 ? detailParts.join(" · ") : undefined,
            tone: "default",
            at: log.createdAt.toISOString(),
          });
        }
      }

      events.push({
        id: `created-${order.id}`,
        title: `Order ${order.orderNumber} created`,
        detail: `Source: ${order.source} · Total: ${order.currency} ${totalAmountNum.toFixed(2)}`,
        tone: "default",
        at: order.orderedAt.toISOString(),
      });

      return events.sort(
        (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
      );
    })(),
  };
}

export async function createOrder(input: z.infer<typeof orderCreateSchema>) {
  const orderNumber = await generateOrderNumber();
  const isPayByLink = input.paymentOption === "PAYMENT_LINK";

  // Server-side price verification: never trust unit prices from the browser
  const variantIds = input.items
    .map((i) => i.variantId)
    .filter((id): id is string => Boolean(id));
  const productIds = input.items
    .map((i) => i.productId)
    .filter((id): id is string => Boolean(id));

  const [dbVariants, dbProducts] = await Promise.all([
    variantIds.length > 0
      ? db.productVariant.findMany({
          where: { id: { in: variantIds } },
          select: { id: true, price: true },
        })
      : Promise.resolve([]),
    productIds.length > 0
      ? db.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, title: true, basePrice: true },
        })
      : Promise.resolve([]),
  ]);

  const variantMap = new Map(dbVariants.map((v) => [v.id, Number(v.price)]));
  const productMap = new Map(
    dbProducts.map((p) => [p.id, { title: p.title, basePrice: Number(p.basePrice) }])
  );

  const verifiedItems = input.items.map((item) => {
    let unitPrice = item.unitPrice;
    if (item.variantId && variantMap.has(item.variantId)) {
      unitPrice = variantMap.get(item.variantId)!;
    } else if (item.productId && productMap.has(item.productId)) {
      unitPrice = productMap.get(item.productId)!.basePrice;
    }
    return {
      ...item,
      unitPrice: Number(Math.max(0, unitPrice).toFixed(2)),
    };
  });

  const subtotal = Number(
    verifiedItems
      .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
      .toFixed(2)
  );

  const rawDiscount =
    input.discountType === "PERCENT"
      ? Number(
          (
            (subtotal * Math.min(100, Math.max(0, input.discountValue ?? 0))) /
            100
          ).toFixed(2)
        )
      : Math.max(0, input.discountValue ?? input.discountAmount);
  const discountAmount = Number(Math.min(subtotal, rawDiscount).toFixed(2));

  const taxable = Math.max(0, subtotal - discountAmount);
  // 5% UAE VAT is included in item prices (vat = taxable * 5 / 105)
  const vatAmount = Number(((taxable * 5) / 105).toFixed(2));
  const totalAmount = Number(
    (taxable + Math.max(0, input.shippingFee)).toFixed(2)
  );

  const expectedDate = input.expectedDeliveryDate?.trim()
    ? new Date(`${input.expectedDeliveryDate.trim()}T09:00:00+04:00`)
    : null;

  const createdOrder = await db.$transaction(async (tx) => {
    let customerId = input.customerId?.trim() || "";
    let shippingAddressId = input.shippingAddressId?.trim() || null;

    if (customerId && input.customerEdits) {
      await tx.customer.update({
        where: { id: customerId },
        data: {
          ...(input.customerEdits.fullName
            ? { fullName: input.customerEdits.fullName.trim() }
            : {}),
          ...(input.customerEdits.phone
            ? { phone: normalizePhone(input.customerEdits.phone) }
            : {}),
          ...(input.customerEdits.secondaryPhone !== undefined
            ? {
                secondaryPhone: input.customerEdits.secondaryPhone?.trim()
                  ? normalizePhone(input.customerEdits.secondaryPhone)
                  : null,
              }
            : {}),
          ...(input.customerEdits.email !== undefined
            ? {
                email: input.customerEdits.email?.trim().toLowerCase() || null,
              }
            : {}),
        },
      });
    }

    if (customerId && input.newAddress) {
      const createdAddr = await tx.customerAddress.create({
        data: {
          customerId,
          label: input.newAddress.label || "Delivery",
          country: "UAE",
          emirate: input.newAddress.emirate,
          city: input.newAddress.emirate,
          street: input.newAddress.street,
          instructions: input.newAddress.instructions || null,
          isDefault: false,
        },
      });
      shippingAddressId = createdAddr.id;
    }

    if (!customerId && input.quickCustomer) {
      const normalizedPhone = normalizePhone(input.quickCustomer.phone);
      const normalizedSecondary = input.quickCustomer.secondaryPhone?.trim()
        ? normalizePhone(input.quickCustomer.secondaryPhone)
        : null;
      const normalizedEmail =
        input.quickCustomer.email?.trim().toLowerCase() || null;

      const existingCustomer = await tx.customer.findUnique({
        where: { phone: normalizedPhone },
      });

      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const count = await tx.customer.count();
        const createdCustomer = await tx.customer.create({
          data: {
            customerCode: `CUST-${String(count + 1).padStart(4, "0")}`,
            fullName: input.quickCustomer.fullName,
            phone: normalizedPhone,
            secondaryPhone: normalizedSecondary,
            email: normalizedEmail,
            whatsapp: normalizedPhone,
            country: "UAE",
            city: input.quickCustomer.emirate,
            addresses: {
              create: {
                label: "Primary",
                country: "UAE",
                emirate: input.quickCustomer.emirate,
                city: input.quickCustomer.emirate,
                street: input.quickCustomer.street || input.quickCustomer.emirate,
                instructions: input.quickCustomer.instructions || null,
                isDefault: true,
              },
            },
          },
          include: { addresses: true },
        });
        customerId = createdCustomer.id;
        shippingAddressId = createdCustomer.addresses[0]?.id ?? null;
      }
    }

    if (!customerId) {
      throw new Error("Customer is required to create an order.");
    }

    const paymentModeTag = isPayByLink
      ? "Payment Mode: Pay by Link (Not Paid)"
      : "Payment Mode: Cash on Delivery (COD · Not Paid)";
    const combinedInternalNotes = input.internalNotes?.trim()
      ? `${paymentModeTag}\n${input.internalNotes.trim()}`
      : paymentModeTag;

    const order = await tx.order.create({
      data: {
        orderNumber,
        customerId,
        shippingAddressId,
        status: "PENDING",
        paymentStatus: "PENDING",
        source: input.source,
        currency: "AED",
        subtotal,
        discountAmount,
        vatAmount,
        shippingFee: Math.max(0, input.shippingFee),
        totalAmount,
        tailoringNotes: input.tailoringNotes || null,
        internalNotes: combinedInternalNotes,
        isUrgent: input.isUrgent ?? false,
        expectedDeliveryDate: expectedDate,
        customLabel: input.customLabel?.trim() || null,
        items: {
          create: verifiedItems.map((item) => ({
            productId: item.productId || null,
            variantId: item.variantId || null,
            titleSnapshot: item.titleSnapshot,
            skuSnapshot: item.skuSnapshot || null,
            sizeSnapshot: item.sizeSnapshot || null,
            colorSnapshot: item.colorSnapshot || null,
            customMeasure: item.customMeasure ?? undefined,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: Number((item.unitPrice * item.quantity).toFixed(2)),
          })),
        },
      },
      include: { items: true, customer: true },
    });

    await tx.customer.update({
      where: { id: customerId },
      data: {
        totalOrders: { increment: 1 },
        totalSpent: { increment: totalAmount },
        outstandingBalance: { increment: totalAmount },
        lastOrderDate: new Date(),
      },
    });

    return order;
  });

  if (createdOrder.expectedDeliveryDate) {
    scheduleUrgentOrderReminder({
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      expectedDeliveryDate: createdOrder.expectedDeliveryDate,
    }).catch(() => {});
  }

  return createdOrder;
}

export async function updateOrderStatus(params: {
  id: string;
  status?:
    | "DRAFT"
    | "PENDING"
    | "CONFIRMED"
    | "PROCESSING"
    | "TAILORING"
    | "READY_TO_SHIP"
    | "SHIPPED"
    | "DELIVERED"
    | "CANCELLED";
  isUrgent?: boolean;
  expectedDeliveryDate?: string | null;
  customLabel?: string | null;
  cancellationReason?: string;
  tailoringNotes?: string;
  internalNotes?: string;
  discountAmount?: number;
  shippingFee?: number;
  items?: Array<{
    productId?: string | null;
    variantId?: string | null;
    titleSnapshot: string;
    skuSnapshot?: string | null;
    sizeSnapshot?: string | null;
    colorSnapshot?: string | null;
    customMeasure?: Record<string, string> | null;
    quantity: number;
    unitPrice: number;
  }>;
}) {
  const updatedOrder = await db.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id: params.id },
      include: {
        items: true,
        payments: { where: { status: "PAID" } },
      },
    });
    if (!existing) {
      throw new Error("NOT_FOUND");
    }

    const hasPricingChange =
      params.items !== undefined ||
      params.discountAmount !== undefined ||
      params.shippingFee !== undefined;

    let nextSubtotal = Number(existing.subtotal);
    let nextDiscount = Number(existing.discountAmount);
    let nextVat = Number(existing.vatAmount);
    let nextShipping = Number(existing.shippingFee);
    let nextTotal = Number(existing.totalAmount);
    let nextPaymentStatus = existing.paymentStatus;

    if (hasPricingChange) {
      const sourceItems = params.items ?? existing.items.map((it) => ({
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice),
      }));
      nextSubtotal = Number(
        sourceItems
          .reduce((sum, it) => sum + it.quantity * it.unitPrice, 0)
          .toFixed(2)
      );
      nextDiscount = Math.min(
        nextSubtotal,
        Math.max(
          0,
          params.discountAmount !== undefined
            ? params.discountAmount
            : Number(existing.discountAmount)
        )
      );
      const taxableBase = Math.max(0, nextSubtotal - nextDiscount);
      nextVat = Number(((taxableBase * 5) / 105).toFixed(2));
      nextShipping = Math.max(
        0,
        params.shippingFee !== undefined
          ? params.shippingFee
          : Number(existing.shippingFee)
      );
      nextTotal = Number((taxableBase + nextShipping).toFixed(2));

      const paidAmount = existing.payments.reduce(
        (sum, p) => sum + Number(p.amount),
        0
      );
      if (paidAmount >= nextTotal && nextTotal > 0) {
        nextPaymentStatus = "PAID";
      } else if (paidAmount > 0) {
        nextPaymentStatus = "PARTIALLY_PAID";
      } else {
        nextPaymentStatus = "PENDING";
      }

      if (params.items) {
        await tx.orderItem.deleteMany({ where: { orderId: params.id } });
        await tx.orderItem.createMany({
          data: params.items.map((it) => ({
            orderId: params.id,
            productId: it.productId || null,
            variantId: it.variantId || null,
            titleSnapshot: it.titleSnapshot,
            skuSnapshot: it.skuSnapshot || null,
            sizeSnapshot: it.sizeSnapshot || null,
            colorSnapshot: it.colorSnapshot || null,
            customMeasure: it.customMeasure ?? undefined,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            totalPrice: Number((it.quantity * it.unitPrice).toFixed(2)),
          })),
        });
      }

      const deltaTotal = Number(
        (nextTotal - Number(existing.totalAmount)).toFixed(2)
      );
      if (
        deltaTotal !== 0 &&
        existing.status !== "DRAFT" &&
        existing.status !== "CANCELLED"
      ) {
        await tx.customer.update({
          where: { id: existing.customerId },
          data: {
            totalSpent: { increment: deltaTotal },
            outstandingBalance: { increment: deltaTotal },
          },
        });
      }
    }

    const nextExpectedDate =
      params.expectedDeliveryDate !== undefined
        ? params.expectedDeliveryDate
          ? new Date(`${params.expectedDeliveryDate}T09:00:00+04:00`)
          : null
        : existing.expectedDeliveryDate;

    const updated = await tx.order.update({
      where: { id: params.id },
      data: {
        status: params.status ?? existing.status,
        paymentStatus: nextPaymentStatus,
        subtotal: nextSubtotal,
        discountAmount: nextDiscount,
        vatAmount: nextVat,
        shippingFee: nextShipping,
        totalAmount: nextTotal,
        isUrgent:
          params.isUrgent !== undefined ? params.isUrgent : existing.isUrgent,
        expectedDeliveryDate: nextExpectedDate,
        customLabel:
          params.customLabel !== undefined
            ? params.customLabel?.trim() || null
            : existing.customLabel,
        urgentReminderSentAt:
          params.expectedDeliveryDate !== undefined
            ? null
            : existing.urgentReminderSentAt,
        tailoringNotes:
          params.tailoringNotes !== undefined
            ? params.tailoringNotes
            : existing.tailoringNotes,
        internalNotes:
          params.internalNotes !== undefined
            ? params.internalNotes
            : existing.internalNotes,
      },
    });

    if (params.status === "CANCELLED" && existing.status !== "CANCELLED") {
      await tx.cancellation.create({
        data: {
          orderId: params.id,
          reason: params.cancellationReason?.trim() || "Cancelled by admin",
        },
      });
    }

    return updated;
  });

  if (updatedOrder.expectedDeliveryDate) {
    scheduleUrgentOrderReminder({
      orderId: updatedOrder.id,
      orderNumber: updatedOrder.orderNumber,
      expectedDeliveryDate: updatedOrder.expectedDeliveryDate,
    }).catch(() => {});
  }

  return updatedOrder;
}

export async function generateInvoiceForOrder(orderId: string) {
  const existing = await db.invoice.findFirst({
    where: { orderId },
    orderBy: { issuedAt: "desc" },
  });
  if (existing) return existing;

  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new Error("NOT_FOUND");
  }

  const invoiceNumber = await generateInvoiceNumber();

  return db.invoice.create({
    data: {
      invoiceNumber,
      orderId: order.id,
      subtotal: order.subtotal,
      vatAmount: order.vatAmount,
      totalAmount: order.totalAmount,
      currency: order.currency,
    },
  });
}

export async function getOrderCreationOptions() {
  const [customers, products] = await Promise.all([
    db.customer.findMany({
      orderBy: { fullName: "asc" },
      take: 200,
      select: {
        id: true,
        fullName: true,
        phone: true,
        addresses: {
          select: {
            id: true,
            label: true,
            emirate: true,
            street: true,
            isDefault: true,
          },
        },
      },
    }),
    db.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ createdAt: "desc" }, { title: "asc" }],
      take: 1000,
      select: {
        id: true,
        title: true,
        sku: true,
        basePrice: true,
        images: {
          orderBy: { position: "asc" },
          take: 1,
          select: { url: true },
        },
        variants: {
          select: {
            id: true,
            title: true,
            sku: true,
            size: true,
            color: true,
            price: true,
          },
        },
      },
    }),
  ]);

  return {
    customers,
    products: products.map((p) => ({
      id: p.id,
      title: p.title,
      sku: p.sku,
      basePrice: Number(p.basePrice),
      imageUrl: p.images[0]?.url ?? null,
      variants: p.variants.map((v) => ({
        id: v.id,
        title: v.title,
        sku: v.sku,
        size: v.size,
        color: v.color,
        price: Number(v.price),
      })),
    })),
  };
}
