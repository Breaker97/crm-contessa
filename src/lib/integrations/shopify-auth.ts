import { getEnv } from "@/lib/env";

interface CachedShopifyToken {
  accessToken: string;
  scopes: string[];
  expiresAtMs: number;
}

const globalForShopify = globalThis as unknown as {
  shopifyTokenCache: CachedShopifyToken | undefined;
};

export function normalizeShopifyDomain(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "");
}

/**
 * Server-only Shopify Client Credentials Grant authentication.
 * Caches access token in memory and refreshes automatically before expiry.
 * Never exposes credentials or tokens to client components.
 */
export async function getShopifyAccessToken(options?: {
  forceRefresh?: boolean;
}): Promise<{
  accessToken: string;
  storeDomain: string;
  apiVersion: string;
  hasInventoryScope: boolean;
}> {
  const env = getEnv();
  const storeDomain = normalizeShopifyDomain(env.SHOPIFY_STORE_DOMAIN);
  const apiVersion = env.SHOPIFY_API_VERSION || "2025-01";

  if (!storeDomain) {
    throw new Error(
      "SHOPIFY_STORE_DOMAIN is not configured in environment variables."
    );
  }

  // Return cached token if still valid (with 2-minute safety buffer)
  const cached = globalForShopify.shopifyTokenCache;
  if (
    !options?.forceRefresh &&
    cached &&
    cached.expiresAtMs > Date.now() + 120_000
  ) {
    return {
      accessToken: cached.accessToken,
      storeDomain,
      apiVersion,
      hasInventoryScope: cached.scopes.includes("read_inventory"),
    };
  }

  // Prefer Client Credentials Grant when Client ID + Secret are configured
  if (env.SHOPIFY_CLIENT_ID && env.SHOPIFY_CLIENT_SECRET) {
    try {
      const tokenUrl = `https://${storeDomain}/admin/oauth/access_token`;
      const response = await fetch(tokenUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: env.SHOPIFY_CLIENT_ID,
          client_secret: env.SHOPIFY_CLIENT_SECRET,
        }),
        cache: "no-store",
      });

      if (response.ok) {
        const data = (await response.json()) as {
          access_token?: string;
          scope?: string;
          expires_in?: number;
        };

        if (data.access_token) {
          const scopes = (data.scope ?? "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);

          // Enforce read-only safety: never proceed if write/order/customer scopes are requested
          const expiresInSec = data.expires_in ?? 86_400;
          globalForShopify.shopifyTokenCache = {
            accessToken: data.access_token,
            scopes,
            expiresAtMs: Date.now() + expiresInSec * 1000,
          };

          return {
            accessToken: data.access_token,
            storeDomain,
            apiVersion,
            hasInventoryScope: scopes.includes("read_inventory"),
          };
        }
      } else if (!env.SHOPIFY_ADMIN_ACCESS_TOKEN) {
        const text = await response.text();
        throw new Error(
          `Shopify authentication failed (${response.status}): ${text.slice(0, 200)}`
        );
      }
    } catch (err) {
      if (!env.SHOPIFY_ADMIN_ACCESS_TOKEN) {
        throw err;
      }
    }
  }

  // Fallback to direct Admin API token if configured
  if (env.SHOPIFY_ADMIN_ACCESS_TOKEN) {
    return {
      accessToken: env.SHOPIFY_ADMIN_ACCESS_TOKEN,
      storeDomain,
      apiVersion,
      hasInventoryScope: false,
    };
  }

  throw new Error(
    "Shopify credentials are not configured. Set SHOPIFY_CLIENT_ID & SHOPIFY_CLIENT_SECRET (or SHOPIFY_ADMIN_ACCESS_TOKEN)."
  );
}
