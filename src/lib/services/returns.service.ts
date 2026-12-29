import { db } from "@/lib/db";
import type { ExchangeStatus, ReturnStatus } from "@prisma/client";
import type {
  createExchangeSchema,
  createReturnSchema,
} from "@/lib/validation/returns";
import type { z } from "zod";

async function generateReturnNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CC-RET-${year}-`;
  const count = await db.returnRequest.count({
    where: { returnNumber: { startsWith: prefix } },
  });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

async function generateExchangeNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CC-EXC-${year}-`;
  const count = await db.exchange.count({
    where: { exchangeNumber: { startsWith: prefix } },
  });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

export async function listReturnsWorkspaceData(search?: string) {
  const q = search?.trim() ?? "";

  const [returns, exchanges, cancellations, openReturns, openExchanges] =
    await Promise.all([
      db.returnRequest.findMany({
        where: q
          ? {
              OR: [
                { returnNumber: { contains: q, mode: "insensitive" } },
                { reason: { contains: q, mode: "insensitive" } },
                {
                  order: {
                    orderNumber: { contains: q, mode: "insensitive" },
                  },
                },
                {
                  order: {
                    customer: {
                      fullName: { contains: q, mode: "insensitive" },
                    },
                  },
                },
              ],
            }
          : undefined,
        orderBy: { requestedAt: "desc" },
        take: 50,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              customer: { select: { id: true, fullName: true } },
            },
          },
          items: {
            include: {
              orderItem: { select: { titleSnapshot: true } },
            },
          },
        },
      }),
      db.exchange.findMany({
        where: q
          ? {
              OR: [
                { exchangeNumber: { contains: q, mode: "insensitive" } },
                { reason: { contains: q, mode: "insensitive" } },
                {
                  order: {
                    orderNumber: { contains: q, mode: "insensitive" },
                  },
                },
                {
                  order: {
                    customer: {
                      fullName: { contains: q, mode: "insensitive" },
                    },
                  },
                },
              ],
            }
          : undefined,
        orderBy: { requestedAt: "desc" },
        take: 50,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              customer: { select: { id: true, fullName: true } },
            },
          },
          items: {
            include: {
              orderItem: { select: { titleSnapshot: true } },
            },
          },
        },
      }),
      db.cancellation.findMany({
        where: q
          ? {
              OR: [
                { reason: { contains: q, mode: "insensitive" } },
                {
                  order: {
                    orderNumber: { contains: q, mode: "insensitive" },
                  },
                },
              ],
            }
          : undefined,
        orderBy: { cancelledAt: "desc" },
        take: 50,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              totalAmount: true,
              customer: { select: { id: true, fullName: true } },
            },
          },
        },
      }),
      db.returnRequest.count({
        where: {
          status: { in: ["REQUESTED", "APPROVED", "RECEIVED", "INSPECTED"] },
        },
      }),
      db.exchange.count({
        where: {
          status: { in: ["REQUESTED", "APPROVED", "IN_PRODUCTION", "SHIPPED"] },
        },
      }),
    ]);

  return {
    returns: returns.map((r) => ({
      id: r.id,
      returnNumber: r.returnNumber,
      orderId: r.order.id,
      orderNumber: r.order.orderNumber,
      customerName: r.order.customer.fullName,
      status: r.status,
      reason: r.reason,
      itemsSummary: r.items
        .map((i) => `${i.orderItem.titleSnapshot} ×${i.quantity}`)
        .join(", "),
      requestedAt: r.requestedAt.toISOString(),
    })),
    exchanges: exchanges.map((e) => ({
      id: e.id,
      exchangeNumber: e.exchangeNumber,
      orderId: e.order.id,
      orderNumber: e.order.orderNumber,
      customerName: e.order.customer.fullName,
      status: e.status,
      reason: e.reason,
      customPrice: Number(e.customPrice),
      deliveryCharge: Number(e.deliveryCharge),
      itemsSummary: e.items
        .map(
          (i) =>
            `${i.orderItem.titleSnapshot}${i.quantity > 1 ? ` ×${i.quantity}` : ""} → ${[
              i.requestedSize,
              i.requestedColor,
            ]
              .filter(Boolean)
              .join(" / ") || "Replacement"}`
        )
        .join(", "),
      requestedAt: e.requestedAt.toISOString(),
    })),
    cancellations: cancellations.map((c) => ({
      id: c.id,
      orderId: c.order.id,
      orderNumber: c.order.orderNumber,
      customerName: c.order.customer.fullName,
      totalAmount: Number(c.order.totalAmount),
      reason: c.reason,
      cancelledAt: c.cancelledAt.toISOString(),
    })),
    summary: {
      openReturns,
      openExchanges,
      totalCancellations: cancellations.length,
    },
  };
}

export async function createReturnRequest(
  input: z.infer<typeof createReturnSchema>
) {
  const returnNumber = await generateReturnNumber();
  return db.returnRequest.create({
    data: {
      returnNumber,
      orderId: input.orderId,
      status: "REQUESTED",
      reason: input.reason,
      notes: input.notes || null,
      items: {
        create: input.items.map((i) => ({
          orderItemId: i.orderItemId,
          quantity: i.quantity,
          conditionNotes: i.conditionNotes || null,
        })),
      },
    },
  });
}

export async function createExchangeRequest(
  input: z.infer<typeof createExchangeSchema>
) {
  const exchangeNumber = await generateExchangeNumber();
  const requestedQtyById = new Map<string, number>();
  for (const item of input.items) {
    requestedQtyById.set(
      item.orderItemId,
      (requestedQtyById.get(item.orderItemId) ?? 0) + item.quantity
    );
  }

  const orderItems = await db.orderItem.findMany({
    where: {
      orderId: input.orderId,
      id: { in: Array.from(requestedQtyById.keys()) },
    },
    select: { id: true, unitPrice: true, quantity: true, titleSnapshot: true },
  });
  const orderItemById = new Map(orderItems.map((oi) => [oi.id, oi]));

  for (const [orderItemId, combinedQty] of requestedQtyById.entries()) {
    const purchased = orderItemById.get(orderItemId);
    if (!purchased) {
      throw new Error("One or more selected items do not belong to this order.");
    }
    if (combinedQty > purchased.quantity) {
      throw new Error(
        `Cannot return ${combinedQty} pc(s) of "${purchased.titleSnapshot}" — only ${purchased.quantity} purchased.`
      );
    }
  }

  const returnedTotal = Number(
    Array.from(requestedQtyById.entries())
      .reduce(
        (sum, [orderItemId, combinedQty]) =>
          sum + Number(orderItemById.get(orderItemId)!.unitPrice) * combinedQty,
        0
      )
      .toFixed(2)
  );
  const newTotal = Number(
    (input.replacementItems ?? [])
      .reduce((sum, r) => sum + r.unitPrice * r.quantity, 0)
      .toFixed(2)
  );
  const priceDifference = Number(
    ((input.replacementItems?.length ?? 0) > 0
      ? newTotal - returnedTotal
      : 0
    ).toFixed(2)
  );
  const netDue = Math.max(
    0,
    Number(
      (
        priceDifference +
        (input.customPrice ?? 0) +
        (input.deliveryCharge ?? 0)
      ).toFixed(2)
    )
  );

  const replacementSummary =
    input.replacementItems && input.replacementItems.length > 0
      ? input.replacementItems
          .map((r) => {
            const attrs = [r.size, r.color].filter(Boolean).join(" / ");
            return `${r.title}${attrs ? ` (${attrs})` : ""} ×${r.quantity} @ AED ${r.unitPrice.toFixed(2)}`;
          })
          .join(", ")
      : null;

  const combinedNotes = [
    input.notes?.trim() || null,
    replacementSummary ? `New items: ${replacementSummary}` : null,
    input.replacementItems && input.replacementItems.length > 0
      ? `Returned: AED ${returnedTotal.toFixed(2)} · New: AED ${newTotal.toFixed(2)} · Net Due: AED ${netDue.toFixed(2)}`
      : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const exchange = await db.exchange.create({
    data: {
      exchangeNumber,
      orderId: input.orderId,
      status: "REQUESTED",
      reason: input.reason,
      notes: combinedNotes || null,
      customPrice: input.customPrice ?? 0,
      deliveryCharge: input.deliveryCharge ?? 0,
      items: {
        create: input.items.map((i) => ({
          orderItemId: i.orderItemId,
          requestedSize: i.requestedSize || null,
          requestedColor: i.requestedColor || null,
          quantity: i.quantity,
        })),
      },
    },
  });

  return { exchange, returnedTotal, newTotal, priceDifference, netDue };
}

export async function updateReturnStatus(id: string, status: ReturnStatus) {
  return db.returnRequest.update({
    where: { id },
    data: {
      status,
      resolvedAt:
        status === "REFUNDED" || status === "REJECTED" ? new Date() : null,
    },
  });
}

export async function updateExchangeStatus(id: string, status: ExchangeStatus) {
  return db.exchange.update({
    where: { id },
    data: {
      status,
      completedAt:
        status === "COMPLETED" || status === "REJECTED" ? new Date() : null,
    },
  });
}

export async function getReturnableOrderOptions() {
  const orders = await db.order.findMany({
    where: { status: { not: "CANCELLED" } },
    orderBy: { orderedAt: "desc" },
    take: 100,
    select: {
      id: true,
      orderNumber: true,
      customer: { select: { fullName: true } },
      items: {
        select: {
          id: true,
          titleSnapshot: true,
          sizeSnapshot: true,
          colorSnapshot: true,
          quantity: true,
          unitPrice: true,
        },
      },
    },
  });

  return orders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customer.fullName,
    items: o.items.map((it) => ({
      ...it,
      unitPrice: Number(it.unitPrice),
    })),
  }));
}
