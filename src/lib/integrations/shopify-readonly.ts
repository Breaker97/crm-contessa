/**
 * Read-Only Shopify Product Catalog Adapter (Foundation for Part 2).
 * Contessa CRM NEVER imports or syncs orders/customers from Shopify.
 */
export interface ShopifyProductSummary {
  shopifyProductId: string;
  handle: string;
  title: string;
  category: string | null;
  variantsCount: number;
}

export interface ShopifyReadOnlyClient {
  testConnection(): Promise<{ ok: boolean; shopName?: string; error?: string }>;
  fetchProductsPage(cursor?: string): Promise<{
    products: ShopifyProductSummary[];
    nextCursor: string | null;
  }>;
}

export function createShopifyReadOnlyStub(): ShopifyReadOnlyClient {
  return {
    async testConnection() {
      return {
        ok: false,
        error: "Shopify read-only product sync will be activated in Part 2.",
      };
    },
    async fetchProductsPage() {
      return { products: [], nextCursor: null };
    },
  };
}
