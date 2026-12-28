import { getShopifyAccessToken } from "@/lib/integrations/shopify-auth";

export interface ShopifyRawVariant {
  id: number;
  title: string;
  sku: string | null;
  price: string;
  compare_at_price: string | null;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  inventory_quantity?: number;
  inventory_management?: string | null;
}

export interface ShopifyRawImage {
  id: number;
  src: string;
  alt: string | null;
  position: number;
}

export interface ShopifyRawOption {
  name: string;
  position: number;
}

export interface ShopifyRawProduct {
  id: number;
  title: string;
  handle: string;
  body_html: string | null;
  vendor: string | null;
  product_type: string | null;
  status: "active" | "archived" | "draft";
  created_at?: string;
  options?: ShopifyRawOption[];
  variants: ShopifyRawVariant[];
  images: ShopifyRawImage[];
}

function parseNextPageUrl(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  const parts = linkHeader.split(",");
  for (const part of parts) {
    const match = part.match(/<([^>]+)>;\s*rel="next"/);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripHtml(html: string | null): string | null {
  if (!html) return null;
  const text = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text || null;
}

export interface NormalizedShopifyProduct {
  shopifyProductId: string;
  handle: string;
  title: string;
  description: string | null;
  category: string | null;
  vendor: string | null;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  basePrice: number;
  compareAtPrice: number | null;
  shopifyCreatedAt: Date | null;
  variants: {
    shopifyVariantId: string;
    sku: string | null;
    title: string;
    size: string | null;
    color: string | null;
    price: number;
    compareAtPrice: number | null;
    inventoryTracked: boolean;
    inventoryQty: number | null;
  }[];
  images: {
    shopifyImageId: string;
    url: string;
    altText: string | null;
    position: number;
  }[];
}

/**
 * Strictly READ-ONLY Shopify Product Count fetcher.
 * Calls `/admin/api/{version}/products/count.json`.
 */
export async function fetchShopifyProductsCount(): Promise<number | null> {
  try {
    const { accessToken, storeDomain, apiVersion } =
      await getShopifyAccessToken();

    const res = await fetch(
      `https://${storeDomain}/admin/api/${apiVersion}/products/count.json?status=active,archived`,
      {
        method: "GET",
        headers: {
          "X-Shopify-Access-Token": accessToken,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as { count?: number };
    return typeof data.count === "number" ? data.count : null;
  } catch {
    return null;
  }
}

/**
 * Strictly READ-ONLY Shopify Product Catalogue fetcher.
 * Only calls `/admin/api/{version}/products.json`. Never accesses orders or customers.
 */
export async function fetchAllShopifyProducts(): Promise<{
  products: NormalizedShopifyProduct[];
  hasInventoryScope: boolean;
}> {
  const { accessToken, storeDomain, apiVersion, hasInventoryScope } =
    await getShopifyAccessToken();

  let nextUrl: string | null =
    `https://${storeDomain}/admin/api/${apiVersion}/products.json?limit=250&status=active,archived`;

  const collected: NormalizedShopifyProduct[] = [];

  while (nextUrl) {
    let attempts = 0;
    let res: Response | null = null;

    while (attempts < 4) {
      attempts += 1;
      res = await fetch(nextUrl, {
        method: "GET",
        headers: {
          "X-Shopify-Access-Token": accessToken,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("Retry-After") ?? "2");
        await sleep(Math.max(1, retryAfter) * 1000);
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      const errBody = res ? await res.text() : "No response";
      throw new Error(
        `Shopify products API error (${res?.status ?? 0}): ${errBody.slice(0, 200)}`
      );
    }

    const data = (await res.json()) as { products?: ShopifyRawProduct[] };
    const batch = data.products ?? [];

    for (const p of batch) {
      const options = p.options ?? [];
      const sizeIdx = options.findIndex((o) =>
        o.name.toLowerCase().includes("size")
      );
      const colorIdx = options.findIndex(
        (o) =>
          o.name.toLowerCase().includes("color") ||
          o.name.toLowerCase().includes("colour")
      );

      const variants = p.variants.map((v) => {
        const optValues = [v.option1, v.option2, v.option3];
        const size =
          sizeIdx >= 0
            ? optValues[sizeIdx] ?? null
            : v.option1 && v.option1 !== "Default Title"
              ? v.option1
              : null;
        const color = colorIdx >= 0 ? optValues[colorIdx] ?? null : v.option2 ?? null;

        return {
          shopifyVariantId: String(v.id),
          sku: v.sku?.trim() || null,
          title: v.title,
          size,
          color,
          price: Number(v.price) || 0,
          compareAtPrice: v.compare_at_price
            ? Number(v.compare_at_price)
            : null,
          inventoryTracked:
            hasInventoryScope && typeof v.inventory_quantity === "number",
          inventoryQty:
            hasInventoryScope && typeof v.inventory_quantity === "number"
              ? v.inventory_quantity
              : null,
        };
      });

      const firstVariant = variants[0];

      collected.push({
        shopifyProductId: String(p.id),
        handle: p.handle,
        title: p.title,
        description: stripHtml(p.body_html),
        category: p.product_type?.trim() || null,
        vendor: p.vendor?.trim() || null,
        status:
          p.status === "archived"
            ? "ARCHIVED"
            : p.status === "draft"
              ? "DRAFT"
              : "ACTIVE",
        basePrice: firstVariant?.price ?? 0,
        compareAtPrice: firstVariant?.compareAtPrice ?? null,
        shopifyCreatedAt: p.created_at ? new Date(p.created_at) : null,
        variants,
        images: (p.images ?? []).map((img) => ({
          shopifyImageId: String(img.id),
          url: img.src,
          altText: img.alt ?? p.title,
          position: img.position,
        })),
      });
    }

    // Respect Shopify leaky-bucket rate limit
    const limitHeader = res.headers.get("X-Shopify-Shop-Api-Call-Limit");
    if (limitHeader) {
      const [used, max] = limitHeader.split("/").map(Number);
      if (used && max && used / max > 0.8) {
        await sleep(600);
      }
    }

    nextUrl = parseNextPageUrl(res.headers.get("Link"));
  }

  return { products: collected, hasInventoryScope };
}
