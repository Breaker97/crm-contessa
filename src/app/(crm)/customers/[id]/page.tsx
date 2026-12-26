import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getCustomerById } from "@/lib/services/customer.service";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerDetailView } from "@/components/customers/customer-detail-view";

export const metadata: Metadata = {
  title: "Customer Profile",
};

async function CustomerDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const customer = await getCustomerById(id);
  if (!customer) {
    notFound();
  }
  return <CustomerDetailView customer={customer} />;
}

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <CustomerDetailContent params={params} />
    </Suspense>
  );
}
