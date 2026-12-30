import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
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
    <Suspense fallback={<ContessaPageSkeleton />}>
      <CommunicationsContent />
    </Suspense>
  );
}
