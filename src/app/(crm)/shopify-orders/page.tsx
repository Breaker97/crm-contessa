import { Suspense } from "react";
import { connection } from "next/server";
import { listShopifyOrders } from "@/lib/services/shopify-order.service";
import { ShopifyOrdersWorkspace } from "@/components/shopify-orders/shopify-orders-workspace";
import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";

async function ShopifyOrdersContent() {
  await connection();
  const data = await listShopifyOrders({ tab: "unfulfilled" });
  return (
    <ShopifyOrdersWorkspace
      initialItems={data.items}
      initialCounts={data.counts}
    />
  );
}

export default function ShopifyOrdersPage() {
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <ShopifyOrdersContent />
    </Suspense>
  );
}
