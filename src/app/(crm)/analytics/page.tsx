import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getAnalyticsReport } from "@/lib/services/analytics.service";
import { Skeleton } from "@/components/ui/skeleton";
import { AnalyticsWorkspace } from "@/components/analytics/analytics-workspace";

export const metadata: Metadata = {
  title: "Analytics & Reports",
};

async function AnalyticsContent() {
  await connection();
  const report = await getAnalyticsReport();
  return <AnalyticsWorkspace initialReport={report} />;
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <AnalyticsContent />
    </Suspense>
  );
}
