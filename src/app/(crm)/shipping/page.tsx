import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listDeliveries } from "@/lib/services/shipping.service";
import { Skeleton } from "@/components/ui/skeleton";
import { ShippingWorkspace } from "@/components/shipping/shipping-workspace";

export const metadata: Metadata = {
  title: "Shipping",
};

async function ShippingContent() {
  await connection();
  const data = await listDeliveries({ page: 1, pageSize: 20 });

  return (
    <ShippingWorkspace
      initialItems={data.items}
      initialTotal={data.total}
      initialCouriers={data.couriers}
      initialSummary={data.summary}
    />
  );
}

export default function ShippingPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-14 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <ShippingContent />
    </Suspense>
  );
}
