import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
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
    <Suspense fallback={<ContessaPageSkeleton />}>
      <ShippingContent />
    </Suspense>
  );
}
