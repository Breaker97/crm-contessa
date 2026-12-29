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
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-14 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <OrdersContent />
    </Suspense>
  );
}
