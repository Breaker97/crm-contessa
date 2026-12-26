import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listProducts } from "@/lib/services/product.service";
import { getProductSyncSummary } from "@/lib/services/product-sync.service";
import { Skeleton } from "@/components/ui/skeleton";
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
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-14 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-64 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
