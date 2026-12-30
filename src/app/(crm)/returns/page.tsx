import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listReturnsWorkspaceData } from "@/lib/services/returns.service";
import { Skeleton } from "@/components/ui/skeleton";
import { ReturnsWorkspace } from "@/components/returns/returns-workspace";

export const metadata: Metadata = {
  title: "Returns & Exchanges",
};

async function ReturnsContent() {
  await connection();
  const data = await listReturnsWorkspaceData();

  return (
    <ReturnsWorkspace
      initialReturns={data.returns}
      initialExchanges={data.exchanges}
      initialCancellations={data.cancellations}
      initialSummary={data.summary}
    />
  );
}

export default function ReturnsPage() {
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <ReturnsContent />
    </Suspense>
  );
}
