import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listProducts } from "@/lib/services/product.service";
import { getProductSyncSummary } from "@/lib/services/product-sync.service";
import { ProductsWorkspace } from "@/components/products/products-workspace";

export const metadata: Metadata = {
  title: "Products",
};

async function ProductsContent() {
  await connection();
  const [productsData, syncSummary] = await Promise.all([
    listProducts({ page: 1, pageSize: 24 }),
    getProductSyncSummary(),
  ]);

  return (
    <ProductsWorkspace
      initialItems={productsData.items}
      initialTotal={productsData.total}
      initialStats={productsData.stats}
      initialSyncSummary={{
        latestLog: syncSummary.latestLog
          ? {
              id: syncSummary.latestLog.id,
              status: syncSummary.latestLog.status,
              startedAt: syncSummary.latestLog.startedAt.toISOString(),
              finishedAt:
                syncSummary.latestLog.finishedAt?.toISOString() ?? null,
              totalFetched: syncSummary.latestLog.totalFetched,
              createdCount: syncSummary.latestLog.createdCount,
              updatedCount: syncSummary.latestLog.updatedCount,
              archivedCount: syncSummary.latestLog.archivedCount,
              failedCount: syncSummary.latestLog.failedCount,
              errors: syncSummary.latestLog.errors,
            }
          : null,
        totalShopifyProducts: syncSummary.totalShopifyProducts,
        shopifyStoreTotal: syncSummary.shopifyStoreTotal,
        balanceToSync: syncSummary.balanceToSync,
        syncPercent: syncSummary.syncPercent,
      }}
    />
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <ProductsContent />
    </Suspense>
  );
}
