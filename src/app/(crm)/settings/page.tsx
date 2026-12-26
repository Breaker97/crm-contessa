import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { pingRedis } from "@/lib/queue/redis";
import { isR2Configured } from "@/lib/storage/r2";
import { getAdminSession } from "@/lib/auth/session";
import { getAllSettings } from "@/lib/services/settings.service";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/crm/page-header";
import { StatusBadge } from "@/components/crm/status-badge";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";

export const metadata: Metadata = {
  title: "Settings",
};

async function SettingsContent() {
  await connection();
  const env = getEnv();
  const session = await getAdminSession();

  let dbConnected = false;
  try {
    await db.$queryRaw`SELECT 1`;
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  const [redisConnected, initialSettings] = await Promise.all([
    pingRedis(),
    dbConnected
      ? getAllSettings()
      : Promise.resolve({
          general: {},
          company: {},
          currency: {},
          invoice: {},
          notifications: {},
          integrations: {},
        }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="General, company, UAE VAT/AED, invoices, encrypted integrations, notifications, and administrator security."
        badge={
          <StatusBadge
            status={dbConnected ? "active" : "pending"}
            label={dbConnected ? "Database Connected" : "DB Offline"}
          />
        }
      />

      <SettingsWorkspace
        initialSettings={initialSettings}
        infraStatus={{
          database: dbConnected,
          redis: redisConnected,
          r2Configured: isR2Configured(),
          r2Bucket: env.R2_BUCKET_NAME,
        }}
        adminEmail={session?.email ?? env.ADMIN_EMAIL}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
