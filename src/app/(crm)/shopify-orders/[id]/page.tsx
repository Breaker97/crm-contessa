import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getShopifyOrderById } from "@/lib/services/shopify-order.service";
import { ShopifyOrderDetailView } from "@/components/shopify-orders/shopify-order-detail-view";
import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";

async function ShopifyOrderDetailContent({ id }: { id: string }) {
  await connection();
  const order = await getShopifyOrderById(id);
  if (!order) notFound();
  return <ShopifyOrderDetailView initialOrder={order} />;
}

export default async function ShopifyOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <ShopifyOrderDetailContent id={id} />
    </Suspense>
  );
}
