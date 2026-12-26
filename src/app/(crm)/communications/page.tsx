import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listCommunicationsData } from "@/lib/services/communications.service";
import { Skeleton } from "@/components/ui/skeleton";
import { CommunicationsWorkspace } from "@/components/communications/communications-workspace";

export const metadata: Metadata = {
  title: "Communications",
};

async function CommunicationsContent() {
  await connection();
  const data = await listCommunicationsData();
  return <CommunicationsWorkspace initialData={data} />;
}

export default function CommunicationsPage() {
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
      <CommunicationsContent />
    </Suspense>
  );
}
