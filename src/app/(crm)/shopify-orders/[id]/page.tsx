import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getShopifyOrderById } from "@/lib/services/shopify-order.service";
import { ShopifyOrderDetailView } from "@/components/shopify-orders/shopify-order-detail-view";
import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";

async function ShopifyOrderDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const order = await getShopifyOrderById(id);
  if (!order) notFound();
  return <ShopifyOrderDetailView initialOrder={order} />;
}

export default function ShopifyOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <ShopifyOrderDetailContent params={params} />
    </Suspense>
  );
}
