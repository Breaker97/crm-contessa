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
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-14 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <AnalyticsContent />
    </Suspense>
  );
}
