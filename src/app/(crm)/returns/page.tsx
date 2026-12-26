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
      <ReturnsContent />
    </Suspense>
  );
}
