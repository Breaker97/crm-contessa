import crypto from "crypto";
import { getEnv } from "@/lib/env";
import { getShopifyAccessToken } from "@/lib/integrations/shopify-auth";

export interface ShopifyRawNoteAttribute {
  name: string;
  value: string | number | null;
}

export interface ShopifyRawLineItemProperty {
  name: string;
  value: string | number | null;
}

export interface ShopifyRawLineItem {
  id: number;
  product_id: number | null;
  variant_id: number | null;
  title: string;
  name?: string;
  variant_title: string | null;
  sku: string | null;
  quantity: number;
  price: string;
  properties?: ShopifyRawLineItemProperty[];
}

export interface ShopifyRawAddress {
  first_name?: string | null;
  last_name?: string | null;
  name?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  province?: string | null;
  country?: string | null;
  zip?: string | null;
  phone?: string | null;
}

export interface ShopifyRawOrder {
  id: number;
  order_number?: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  created_at: string;
  cancelled_at?: string | null;
  closed_at?: string | null;
  financial_status?: string | null;
  fulfillment_status?: string | null;
  tags?: string | null;
  currency?: string | null;
  total_price?: string | null;
  subtotal_price?: string | null;
  total_discounts?: string | null;
  total_shipping_price_set?: {
    shop_money?: { amount?: string };
  };
  note?: string | null;
  note_attributes?: ShopifyRawNoteAttribute[];
  customer?: {
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  shipping_address?: ShopifyRawAddress | null;
  billing_address?: ShopifyRawAddress | null;
  line_items: ShopifyRawLineItem[];
}

function parseNextPageUrl(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(",")) {
    const match = part.match(/<([^>]+)>;\s*rel="next"/);
    if (match?.[1]) return match[1];
  }
  return null;
}

/**
 * Verifies Shopify webhook HMAC-SHA256 header (`x-shopify-hmac-sha256`).
 * Uses `SHOPIFY_WEBHOOK_SECRET` or falls back to `SHOPIFY_CLIENT_SECRET`.
 */
export function verifyShopifyWebhookHmac(
  rawBody: string,
  hmacHeader: string | null
): boolean {
  if (!hmacHeader) return false;
  const env = getEnv();
  const secret = env.SHOPIFY_WEBHOOK_SECRET || env.SHOPIFY_CLIENT_SECRET;
  if (!secret) return false;

  const computed = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  const a = Buffer.from(computed);
  const b = Buffer.from(hmacHeader);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Read-only fetch of all open, unfulfilled orders from Shopify.
 * Requires `read_orders` scope on the Shopify app.
 */
export async function fetchShopifyUnfulfilledOrders(): Promise<
  ShopifyRawOrder[]
> {
  let { accessToken, storeDomain, apiVersion } =
    await getShopifyAccessToken();

  const orders: ShopifyRawOrder[] = [];
  let url: string | null =
    `https://${storeDomain}/admin/api/${apiVersion}/orders.json?status=open&fulfillment_status=unfulfilled&limit=250`;

  let pageGuard = 0;
  let retriedToken = false;
  while (url && pageGuard < 20) {
    pageGuard++;
    let res = await fetch(url, {
      headers: {
        "X-Shopify-Access-Token": accessToken,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (res.status === 403 && !retriedToken) {
      retriedToken = true;
      ({ accessToken, storeDomain, apiVersion } = await getShopifyAccessToken({
        forceRefresh: true,
      }));
      res = await fetch(url, {
        headers: {
          "X-Shopify-Access-Token": accessToken,
          Accept: "application/json",
        },
        cache: "no-store",
      });
    }

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(
        `Shopify orders fetch failed (${res.status}): ${body.slice(0, 220)}`
      );
    }

    const data = (await res.json()) as { orders?: ShopifyRawOrder[] };
    if (Array.isArray(data.orders)) {
      orders.push(...data.orders);
    }
    url = parseNextPageUrl(res.headers.get("link"));
  }

  return orders;
}

/**
 * Read-only lookup of exact variant → image URLs from Shopify products.
 * Matches `variant.image_id` to `images[].id` so every color variant gets its exact photo.
 */
export async function fetchShopifyVariantImageMap(
  shopifyProductIds: string[]
): Promise<{
  byVariantId: Map<string, string>;
  byProductId: Map<string, string>;
}> {
  const uniqueIds = Array.from(new Set(shopifyProductIds.filter(Boolean)));
  const byVariantId = new Map<string, string>();
  const byProductId = new Map<string, string>();
  if (uniqueIds.length === 0) return { byVariantId, byProductId };

  const { accessToken, storeDomain, apiVersion } =
    await getShopifyAccessToken();

  // Shopify supports comma-separated `ids` (up to 250)
  for (let i = 0; i < uniqueIds.length; i += 100) {
    const chunk = uniqueIds.slice(i, i + 100);
    const url = `https://${storeDomain}/admin/api/${apiVersion}/products.json?ids=${encodeURIComponent(chunk.join(","))}&fields=id,variants,images&limit=250`;
    try {
      const res = await fetch(url, {
        headers: {
          "X-Shopify-Access-Token": accessToken,
          Accept: "application/json",
        },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        products?: {
          id: number;
          variants?: { id: number; image_id?: number | null }[];
          images?: { id: number; src: string; alt?: string | null }[];
        }[];
      };
      for (const p of data.products ?? []) {
        const imgs = p.images ?? [];
        const imgById = new Map<number, string>();
        for (const img of imgs) {
          if (img.id && img.src) imgById.set(img.id, img.src);
        }
        if (imgs[0]?.src) {
          byProductId.set(String(p.id), imgs[0].src);
        }
        for (const v of p.variants ?? []) {
          if (v.image_id && imgById.has(v.image_id)) {
            byVariantId.set(String(v.id), imgById.get(v.image_id)!);
          }
        }
      }
    } catch {
      // Non-blocking fallback to local ProductImage DB
    }
  }

  return { byVariantId, byProductId };
}

/**
 * Read-only lookup of a single Shopify order by numeric ID.
 */
export async function fetchShopifyOrderById(
  shopifyOrderId: string
): Promise<ShopifyRawOrder | null> {
  const { accessToken, storeDomain, apiVersion } =
    await getShopifyAccessToken();

  const res = await fetch(
    `https://${storeDomain}/admin/api/${apiVersion}/orders/${encodeURIComponent(shopifyOrderId)}.json`,
    {
      headers: {
        "X-Shopify-Access-Token": accessToken,
        Accept: "application/json",
      },
      cache: "no-store",
    }
  );

  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Shopify order lookup failed (${res.status}): ${body.slice(0, 200)}`
    );
  }

  const data = (await res.json()) as { order?: ShopifyRawOrder };
  return data.order ?? null;
}
