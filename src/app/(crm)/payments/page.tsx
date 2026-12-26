import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listPayments } from "@/lib/services/payment.service";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentsWorkspace } from "@/components/payments/payments-workspace";

export const metadata: Metadata = {
  title: "Payments",
};

async function PaymentsContent() {
  await connection();
  const data = await listPayments({ page: 1, pageSize: 20 });

  return (
    <PaymentsWorkspace
      initialItems={data.items}
      initialTotal={data.total}
      initialSummary={data.summary}
    />
  );
}

export default function PaymentsPage() {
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
      <PaymentsContent />
    </Suspense>
  );
}
