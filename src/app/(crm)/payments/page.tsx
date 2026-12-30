import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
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
    <Suspense fallback={<ContessaPageSkeleton />}>
      <PaymentsContent />
    </Suspense>
  );
}
