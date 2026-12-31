import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  fetchShopifyOrderById,
  fetchShopifyUnfulfilledOrders,
  fetchShopifyVariantImageMap,
  type ShopifyRawOrder,
} from "@/lib/integrations/shopify-orders";
import { recordAuditLog } from "@/lib/services/audit.service";

const RETENTION_DAYS = 30;
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;

export interface NormalizedShopifyLineItem {
  id: string;
  shopifyProductId: string | null;
  shopifyVariantId: string | null;
  title: string;
  variantTitle: string | null;
  size: string | null;
  color: string | null;
  sku: string | null;
  quantity: number;
  unitPrice: number;
  imageUrl: string | null;
  properties: { name: string; value: string }[];
}

export interface ShopifyOrderDTO {
  id: string;
  shopifyOrderId: string;
  orderNumber: string;
  name: string;
  status: "UNFULFILLED" | "FULFILLED";
  financialStatus: string | null;
  fulfillmentStatus: string | null;
  tags: string | null;
  currency: string;
  totalPrice: number;
  subtotalPrice: number;
  totalShipping: number;
  totalDiscount: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  shippingAddress: {
    name?: string | null;
    address1?: string | null;
    address2?: string | null;
    city?: string | null;
    province?: string | null;
    country?: string | null;
    phone?: string | null;
  } | null;
  note: string | null;
  noteAttributes: { name: string; value: string }[];
  lineItems: NormalizedShopifyLineItem[];
  isUrgent: boolean;
  expectedDeliveryDate: string | null;
  customLabel: string | null;
  internalNotes: string | null;
  orderedAt: string;
  fulfilledAt: string | null;
  lastSyncedAt: string;
}

function isTrackingAttribute(name: string): boolean {
  const n = name.trim().toLowerCase();
  return (
    n.startsWith("_") ||
    n.startsWith("utm_") ||
    n.startsWith("utm ") ||
    n.startsWith("fb_") ||
    n.startsWith("fbclid") ||
    n.startsWith("gclid") ||
    n.startsWith("ttclid") ||
    n.startsWith("msclkid") ||
    n === "referrer" ||
    n === "landing_site" ||
    n === "source_name" ||
    n === "campaign" ||
    n === "ad_id" ||
    n === "adset_id" ||
    n === "campaign_id"
  );
}

function parseVariantParts(variantTitle: string | null): {
  size: string | null;
  color: string | null;
} {
  if (!variantTitle || variantTitle.toLowerCase() === "default title") {
    return { size: null, color: null };
  }
  const parts = variantTitle
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 1) {
    return { size: parts[0], color: null };
  }
  // Common Shopify pattern: "Size / Color" or "Color / Size"
  const firstLooksLikeSize = /^(xs|s|m|l|xl|xxl|xxxl|small|medium|large|\d{2})$/i.test(
    parts[0]
  );
  if (firstLooksLikeSize) {
    return { size: parts[0], color: parts[1] };
  }
  return { size: parts[1], color: parts[0] };
}

async function resolveProductImagesByShopifyIds(
  shopifyProductIds: string[]
): Promise<Map<string, string>> {
  const uniqueIds = Array.from(new Set(shopifyProductIds.filter(Boolean)));
  const map = new Map<string, string>();
  if (uniqueIds.length === 0) return map;

  const products = await db.product.findMany({
    where: { shopifyProductId: { in: uniqueIds } },
    select: {
      shopifyProductId: true,
      images: {
        orderBy: { position: "asc" },
        take: 1,
        select: { url: true },
      },
    },
  });

  for (const p of products) {
    if (p.shopifyProductId && p.images[0]?.url) {
      map.set(p.shopifyProductId, p.images[0].url);
    }
  }
  return map;
}

function buildCustomerName(raw: ShopifyRawOrder): string {
  const cName = [raw.customer?.first_name, raw.customer?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (cName) return cName;
  const sName =
    raw.shipping_address?.name?.trim() ||
    [raw.shipping_address?.first_name, raw.shipping_address?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();
  if (sName) return sName;
  return "Shopify Customer";
}

function isOrderFulfilled(raw: ShopifyRawOrder): boolean {
  const fs = (raw.fulfillment_status ?? "").toLowerCase();
  return fs === "fulfilled";
}

export async function upsertShopifyOrderFromPayload(
  raw: ShopifyRawOrder,
  options?: {
    allowNewFulfilled?: boolean;
    preloadedExisting?: {
      id: string;
      status: "UNFULFILLED" | "FULFILLED";
      fulfilledAt: Date | null;
      importedAsUnfulfilled: boolean;
    } | null;
    preloadedImageMap?: Map<string, string>;
    preloadedShopifyImages?: {
      byVariantId: Map<string, string>;
      byProductId: Map<string, string>;
    };
  }
) {
  const shopifyOrderId = String(raw.id);
  const existing =
    options && "preloadedExisting" in options
      ? options.preloadedExisting
      : await db.shopifyOrder.findUnique({
          where: { shopifyOrderId },
          select: {
            id: true,
            status: true,
            fulfilledAt: true,
            importedAsUnfulfilled: true,
          },
        });

  // If cancelled on Shopify, remove from queue so only active/fulfilled-from-queue orders stay
  if (raw.cancelled_at) {
    if (existing) {
      await db.shopifyOrder.delete({ where: { id: existing.id } });
    }
    return { action: "deleted_cancelled" as const };
  }

  const fulfilled = isOrderFulfilled(raw);

  // Rule: Fulfilled orders should only appear here if they were originally imported as unfulfilled
  if (fulfilled && !existing && !options?.allowNewFulfilled) {
    return { action: "skipped_already_fulfilled" as const };
  }

  const productIds = (raw.line_items ?? [])
    .map((li) => (li.product_id ? String(li.product_id) : ""))
    .filter(Boolean);
  const [imageMap, shopifyImgMaps] =
    options?.preloadedImageMap && options?.preloadedShopifyImages
      ? [options.preloadedImageMap, options.preloadedShopifyImages]
      : await Promise.all([
          resolveProductImagesByShopifyIds(productIds),
          fetchShopifyVariantImageMap(productIds),
        ]);

  const lineItems: NormalizedShopifyLineItem[] = (raw.line_items ?? []).map(
    (li) => {
      const { size, color } = parseVariantParts(li.variant_title);
      const props = (li.properties ?? [])
        .filter((p) => p.name && p.value !== null && p.value !== undefined && String(p.value).trim() !== "")
        .filter((p) => !p.name.startsWith("_"))
        .map((p) => ({ name: p.name.trim(), value: String(p.value).trim() }));

      const shopifyProductId = li.product_id ? String(li.product_id) : null;
      const shopifyVariantId = li.variant_id ? String(li.variant_id) : null;
      const exactVariantImg =
        (shopifyVariantId
          ? shopifyImgMaps.byVariantId.get(shopifyVariantId)
          : undefined) ??
        (shopifyProductId
          ? shopifyImgMaps.byProductId.get(shopifyProductId)
          : undefined) ??
        (shopifyProductId ? imageMap.get(shopifyProductId) : undefined) ??
        null;

      return {
        id: String(li.id),
        shopifyProductId,
        shopifyVariantId,
        title: li.title,
        variantTitle: li.variant_title,
        size,
        color,
        sku: li.sku ?? null,
        quantity: li.quantity || 1,
        unitPrice: Number(li.price || 0),
        imageUrl: exactVariantImg,
        properties: props,
      };
    }
  );

  const noteAttributes = (raw.note_attributes ?? [])
    .filter(
      (a) =>
        a.name &&
        !isTrackingAttribute(a.name) &&
        a.value !== null &&
        a.value !== undefined &&
        String(a.value).trim() !== ""
    )
    .map((a) => ({ name: a.name.trim(), value: String(a.value).trim() }));

  const shippingAddress = raw.shipping_address
    ? {
        name: raw.shipping_address.name ?? null,
        address1: raw.shipping_address.address1 ?? null,
        address2: raw.shipping_address.address2 ?? null,
        city: raw.shipping_address.city ?? null,
        province: raw.shipping_address.province ?? null,
        country: raw.shipping_address.country ?? null,
        phone: raw.shipping_address.phone ?? null,
      }
    : null;

  const orderNumber = (raw.name || `#${raw.order_number ?? raw.id}`).replace(/^#/, "");
  const shippingCost = Number(
    raw.total_shipping_price_set?.shop_money?.amount ?? 0
  );

  const data = {
    orderNumber,
    name: raw.name || `#${orderNumber}`,
    status: fulfilled ? ("FULFILLED" as const) : ("UNFULFILLED" as const),
    financialStatus: raw.financial_status ?? null,
    fulfillmentStatus: raw.fulfillment_status ?? "unfulfilled",
    tags: raw.tags?.trim() || null,
    currency: raw.currency || "AED",
    totalPrice: Number(raw.total_price || 0),
    subtotalPrice: Number(raw.subtotal_price || 0),
    totalShipping: shippingCost,
    totalDiscount: Number(raw.total_discounts || 0),
    customerName: buildCustomerName(raw),
    customerEmail: raw.email || raw.customer?.email || null,
    customerPhone:
      raw.phone ||
      raw.shipping_address?.phone ||
      raw.customer?.phone ||
      raw.billing_address?.phone ||
      null,
    shippingAddressJson: shippingAddress as Prisma.InputJsonValue,
    note: raw.note?.trim() || null,
    noteAttributesJson: noteAttributes as Prisma.InputJsonValue,
    lineItemsJson: lineItems as unknown as Prisma.InputJsonValue,
    orderedAt: new Date(raw.created_at || Date.now()),
    fulfilledAt: fulfilled
      ? existing?.fulfilledAt ?? new Date()
      : null,
    lastSyncedAt: new Date(),
  };

  if (existing) {
    await db.shopifyOrder.update({
      where: { id: existing.id },
      data,
    });
    return {
      action: fulfilled && existing.status === "UNFULFILLED"
        ? ("moved_to_fulfilled" as const)
        : ("updated" as const),
    };
  }

  await db.shopifyOrder.create({
    data: {
      shopifyOrderId,
      importedAsUnfulfilled: !fulfilled,
      ...data,
    },
  });

  return { action: "created" as const };
}

/**
 * Deletes fulfilled orders older than 30 days.
 */
export async function pruneExpiredFulfilledShopifyOrders(): Promise<number> {
  const cutoff = new Date(Date.now() - RETENTION_MS);
  const res = await db.shopifyOrder.deleteMany({
    where: {
      status: "FULFILLED",
      fulfilledAt: { lt: cutoff },
    },
  });
  return res.count;
}

/**
 * Full read-only sync of Shopify unfulfilled orders + moves fulfilled orders to the 30-day tab
 * + auto-deletes fulfilled orders older than 30 days.
 */
export async function syncShopifyOrders() {
  const unfulfilledRaw = await fetchShopifyUnfulfilledOrders();
  const seenIds = new Set<string>();

  let created = 0;
  let updated = 0;
  let movedToFulfilled = 0;
  let deletedCancelled = 0;

  // Batch-fetch ALL product/variant images AND existing DB rows once (prevents Amplify 504 timeout!)
  const allProductIds = Array.from(
    new Set(
      unfulfilledRaw.flatMap((raw) =>
        (raw.line_items ?? [])
          .map((li) => (li.product_id ? String(li.product_id) : ""))
          .filter(Boolean)
      )
    )
  );
  const [preloadedImageMap, preloadedShopifyImages, allExistingRows] =
    await Promise.all([
      resolveProductImagesByShopifyIds(allProductIds),
      fetchShopifyVariantImageMap(allProductIds),
      db.shopifyOrder.findMany({
        select: {
          id: true,
          shopifyOrderId: true,
          status: true,
          fulfilledAt: true,
          importedAsUnfulfilled: true,
        },
      }),
    ]);

  const existingByShopifyId = new Map(
    allExistingRows.map((row) => [row.shopifyOrderId, row])
  );

  // Upsert orders in parallel chunks of 4 (matches Supabase pooler connection_limit=5 safely)
  const BATCH_SIZE = 4;
  for (let i = 0; i < unfulfilledRaw.length; i += BATCH_SIZE) {
    const batch = unfulfilledRaw.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map((raw) => {
        const sid = String(raw.id);
        seenIds.add(sid);
        return upsertShopifyOrderFromPayload(raw, {
          preloadedExisting: existingByShopifyId.get(sid) ?? null,
          preloadedImageMap,
          preloadedShopifyImages,
        });
      })
    );
    for (const result of results) {
      if (result.action === "created") created++;
      else if (result.action === "updated") updated++;
      else if (result.action === "deleted_cancelled") deletedCancelled++;
    }
  }

  // Check existing UNFULFILLED rows that disappeared from Shopify's unfulfilled list (batches of 3)
  const existingUnfulfilled = allExistingRows.filter(
    (row) => row.status === "UNFULFILLED" && !seenIds.has(row.shopifyOrderId)
  );

  for (let i = 0; i < existingUnfulfilled.length; i += 3) {
    const batch = existingUnfulfilled.slice(i, i + 3);
    await Promise.all(
      batch.map(async (row) => {
        try {
          const latest = await fetchShopifyOrderById(row.shopifyOrderId);
          if (!latest || latest.cancelled_at) {
            await db.shopifyOrder.delete({ where: { id: row.id } });
            deletedCancelled++;
          } else if (isOrderFulfilled(latest)) {
            await upsertShopifyOrderFromPayload(latest, {
              preloadedExisting: row,
              preloadedImageMap,
              preloadedShopifyImages,
            });
            movedToFulfilled++;
          }
        } catch {
          // Skip individual lookup failure safely
        }
      })
    );
  }

  const prunedExpired = await pruneExpiredFulfilledShopifyOrders();

  await recordAuditLog({
    action: "shopify.orders_synced",
    entity: "ShopifyOrder",
    metadata: {
      fetched: unfulfilledRaw.length,
      created,
      updated,
      movedToFulfilled,
      deletedCancelled,
      prunedExpired,
    },
  });

  return {
    fetched: unfulfilledRaw.length,
    created,
    updated,
    movedToFulfilled,
    deletedCancelled,
    prunedExpired,
  };
}

export async function handleShopifyOrderWebhook(
  topic: string,
  raw: ShopifyRawOrder
) {
  await pruneExpiredFulfilledShopifyOrders();

  if (topic === "orders/cancelled") {
    await db.shopifyOrder.deleteMany({
      where: { shopifyOrderId: String(raw.id) },
    });
    return { action: "deleted_cancelled" as const };
  }

  const result = await upsertShopifyOrderFromPayload(raw);
  return result;
}

export async function listShopifyOrders(params?: {
  tab?: "unfulfilled" | "fulfilled";
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  items: ShopifyOrderDTO[];
  counts: { unfulfilled: number; fulfilled: number };
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const tab = params?.tab === "fulfilled" ? "fulfilled" : "unfulfilled";
  const search = (params?.search ?? "").trim();
  const pageSize = Math.min(50, Math.max(1, Number(params?.pageSize ?? 50)));
  const page = Math.max(1, Number(params?.page ?? 1));
  const cutoff = new Date(Date.now() - RETENTION_MS);

  // Opportunistic silent cleanup on load
  pruneExpiredFulfilledShopifyOrders().catch(() => {});

  const listWhere: Prisma.ShopifyOrderWhereInput = {
    status: tab === "fulfilled" ? "FULFILLED" : "UNFULFILLED",
    ...(tab === "fulfilled"
      ? { importedAsUnfulfilled: true, fulfilledAt: { gte: cutoff } }
      : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search, mode: "insensitive" } },
            { customerName: { contains: search, mode: "insensitive" } },
            { customerPhone: { contains: search, mode: "insensitive" } },
            { customerEmail: { contains: search, mode: "insensitive" } },
            { note: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [unfulfilledCount, fulfilledCount, total, rows] = await Promise.all([
    db.shopifyOrder.count({ where: { status: "UNFULFILLED" } }),
    db.shopifyOrder.count({
      where: {
        status: "FULFILLED",
        importedAsUnfulfilled: true,
        fulfilledAt: { gte: cutoff },
      },
    }),
    db.shopifyOrder.count({ where: listWhere }),
    db.shopifyOrder.findMany({
      where: listWhere,
      orderBy:
        tab === "fulfilled"
          ? { fulfilledAt: "desc" }
          : { orderedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const items: ShopifyOrderDTO[] = rows.map((r) => ({
    id: r.id,
    shopifyOrderId: r.shopifyOrderId,
    orderNumber: r.orderNumber,
    name: r.name,
    status: r.status,
    financialStatus: r.financialStatus,
    fulfillmentStatus: r.fulfillmentStatus,
    tags: r.tags,
    currency: r.currency,
    totalPrice: Number(r.totalPrice),
    subtotalPrice: Number(r.subtotalPrice),
    totalShipping: Number(r.totalShipping),
    totalDiscount: Number(r.totalDiscount),
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    customerPhone: r.customerPhone,
    shippingAddress: (r.shippingAddressJson as ShopifyOrderDTO["shippingAddress"]) ?? null,
    note: r.note,
    noteAttributes: Array.isArray(r.noteAttributesJson)
      ? (r.noteAttributesJson as { name: string; value: string }[]).filter(
          (a) => a?.name && !isTrackingAttribute(a.name)
        )
      : [],
    lineItems: Array.isArray(r.lineItemsJson)
      ? (r.lineItemsJson as unknown as NormalizedShopifyLineItem[])
      : [],
    isUrgent: r.isUrgent,
    expectedDeliveryDate: r.expectedDeliveryDate
      ? r.expectedDeliveryDate.toISOString()
      : null,
    customLabel: r.customLabel ?? null,
    internalNotes: r.internalNotes ?? null,
    orderedAt: r.orderedAt.toISOString(),
    fulfilledAt: r.fulfilledAt ? r.fulfilledAt.toISOString() : null,
    lastSyncedAt: r.lastSyncedAt.toISOString(),
  }));

  return {
    items,
    counts: { unfulfilled: unfulfilledCount, fulfilled: fulfilledCount },
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function getShopifyOrderById(
  id: string
): Promise<ShopifyOrderDTO | null> {
  const r = await db.shopifyOrder.findUnique({ where: { id } });
  if (!r) return null;
  return {
    id: r.id,
    shopifyOrderId: r.shopifyOrderId,
    orderNumber: r.orderNumber,
    name: r.name,
    status: r.status,
    financialStatus: r.financialStatus,
    fulfillmentStatus: r.fulfillmentStatus,
    tags: r.tags,
    currency: r.currency,
    totalPrice: Number(r.totalPrice),
    subtotalPrice: Number(r.subtotalPrice),
    totalShipping: Number(r.totalShipping),
    totalDiscount: Number(r.totalDiscount),
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    customerPhone: r.customerPhone,
    shippingAddress:
      (r.shippingAddressJson as ShopifyOrderDTO["shippingAddress"]) ?? null,
    note: r.note,
    noteAttributes: Array.isArray(r.noteAttributesJson)
      ? (r.noteAttributesJson as { name: string; value: string }[]).filter(
          (a) => a?.name && !isTrackingAttribute(a.name)
        )
      : [],
    lineItems: Array.isArray(r.lineItemsJson)
      ? (r.lineItemsJson as unknown as NormalizedShopifyLineItem[])
      : [],
    isUrgent: r.isUrgent,
    expectedDeliveryDate: r.expectedDeliveryDate
      ? r.expectedDeliveryDate.toISOString()
      : null,
    customLabel: r.customLabel ?? null,
    internalNotes: r.internalNotes ?? null,
    orderedAt: r.orderedAt.toISOString(),
    fulfilledAt: r.fulfilledAt ? r.fulfilledAt.toISOString() : null,
    lastSyncedAt: r.lastSyncedAt.toISOString(),
  };
}

export async function updateShopifyOrderMeta(
  id: string,
  input: {
    isUrgent?: boolean;
    expectedDeliveryDate?: string | null;
    customLabel?: string | null;
    internalNotes?: string | null;
  }
): Promise<ShopifyOrderDTO> {
  const updated = await db.shopifyOrder.update({
    where: { id },
    data: {
      ...(typeof input.isUrgent === "boolean"
        ? { isUrgent: input.isUrgent }
        : {}),
      ...(input.expectedDeliveryDate !== undefined
        ? {
            expectedDeliveryDate: input.expectedDeliveryDate
              ? new Date(input.expectedDeliveryDate)
              : null,
          }
        : {}),
      ...(input.customLabel !== undefined
        ? { customLabel: input.customLabel?.trim() || null }
        : {}),
      ...(input.internalNotes !== undefined
        ? { internalNotes: input.internalNotes?.trim() || null }
        : {}),
    },
  });

  await recordAuditLog({
    action: "shopify.order_updated",
    entity: "ShopifyOrder",
    entityId: updated.orderNumber,
    metadata: {
      isUrgent: updated.isUrgent,
      expectedDeliveryDate: updated.expectedDeliveryDate?.toISOString() ?? null,
      customLabel: updated.customLabel,
    },
  });

  return {
    id: updated.id,
    shopifyOrderId: updated.shopifyOrderId,
    orderNumber: updated.orderNumber,
    name: updated.name,
    status: updated.status,
    financialStatus: updated.financialStatus,
    fulfillmentStatus: updated.fulfillmentStatus,
    tags: updated.tags,
    currency: updated.currency,
    totalPrice: Number(updated.totalPrice),
    subtotalPrice: Number(updated.subtotalPrice),
    totalShipping: Number(updated.totalShipping),
    totalDiscount: Number(updated.totalDiscount),
    customerName: updated.customerName,
    customerEmail: updated.customerEmail,
    customerPhone: updated.customerPhone,
    shippingAddress:
      (updated.shippingAddressJson as ShopifyOrderDTO["shippingAddress"]) ??
      null,
    note: updated.note,
    noteAttributes: Array.isArray(updated.noteAttributesJson)
      ? (updated.noteAttributesJson as { name: string; value: string }[]).filter(
          (a) => a?.name && !isTrackingAttribute(a.name)
        )
      : [],
    lineItems: Array.isArray(updated.lineItemsJson)
      ? (updated.lineItemsJson as unknown as NormalizedShopifyLineItem[])
      : [],
    isUrgent: updated.isUrgent,
    expectedDeliveryDate: updated.expectedDeliveryDate
      ? updated.expectedDeliveryDate.toISOString()
      : null,
    customLabel: updated.customLabel ?? null,
    internalNotes: updated.internalNotes ?? null,
    orderedAt: updated.orderedAt.toISOString(),
    fulfilledAt: updated.fulfilledAt ? updated.fulfilledAt.toISOString() : null,
    lastSyncedAt: updated.lastSyncedAt.toISOString(),
  };
}
