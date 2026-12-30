import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listOrders } from "@/lib/services/order.service";
import { Skeleton } from "@/components/ui/skeleton";
import { OrdersWorkspace } from "@/components/orders/orders-workspace";

export const metadata: Metadata = {
  title: "Orders",
};

async function OrdersContent() {
  await connection();
  const data = await listOrders({ page: 1, pageSize: 20 });

  return (
    <OrdersWorkspace
      initialItems={data.items}
      initialTotal={data.total}
      initialStats={data.stats}
    />
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <OrdersContent />
    </Suspense>
  );
}
