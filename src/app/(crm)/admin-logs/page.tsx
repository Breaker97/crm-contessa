import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { isFaizanAdmin, requireAdminSession } from "@/lib/auth/session";
import { listAuditLogs } from "@/lib/services/audit.service";
import { AdminLogsWorkspace } from "@/components/admin-logs/admin-logs-workspace";

async function AdminLogsContent() {
  await connection();
  const session = await requireAdminSession();

  if (!isFaizanAdmin(session)) {
    redirect("/");
  }

  const { logs } = await listAuditLogs({ limit: 120 });
  return <AdminLogsWorkspace initialLogs={logs} />;
}

export default function AdminLogsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading admin activity logs...
        </div>
      }
    >
      <AdminLogsContent />
    </Suspense>
  );
}
