import { connection } from "next/server";
import { redirect } from "next/navigation";
import { isFaizanAdmin, requireAdminSession } from "@/lib/auth/session";
import { listAuditLogs } from "@/lib/services/audit.service";
import { AdminLogsWorkspace } from "@/components/admin-logs/admin-logs-workspace";

export default async function AdminLogsPage() {
  await connection();
  const session = await requireAdminSession();

  if (!isFaizanAdmin(session)) {
    redirect("/");
  }

  const { logs } = await listAuditLogs({ limit: 120 });
  return <AdminLogsWorkspace initialLogs={logs} />;
}
