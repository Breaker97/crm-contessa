import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getProductById } from "@/lib/services/product.service";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductDetailView } from "@/components/products/product-detail-view";

export const metadata: Metadata = {
  title: "Product Details",
};

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const product = await getProductById(id);
  if (!product) {
    notFound();
  }
  return <ProductDetailView product={product} />;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
