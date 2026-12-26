import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Flame } from "lucide-react";
import { getDashboardStats } from "@/lib/services/dashboard.service";
import { formatDubaiDate } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/crm/status-badge";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { RecentOrdersPanel } from "@/components/dashboard/recent-orders-panel";

export const metadata: Metadata = {
  title: "Dashboard",
};

async function DashboardContent() {
  await connection();
  const { stats, charts, recentOrders, urgentOrders, dbConnected } =
    await getDashboardStats();

  const todayLabel = formatDubaiDate(new Date());

  return (
    <div className="space-y-6">
      {/* Executive Dashboard Header */}
      <div className="flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Dashboard
            </h1>
            {!dbConnected && (
              <StatusBadge status="pending" label="Database Offline" />
            )}
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {todayLabel} · Contessa Collection
          </p>
        </div>

        <Link
          href="/orders"
          className={`inline-flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-sm font-medium transition-colors ${
            stats.urgentPiecesCount > 0
              ? "border-rose-200 bg-rose-50/80 text-rose-800 hover:bg-rose-100/80"
              : "border-border bg-card text-muted-foreground hover:bg-secondary/60"
          }`}
        >
          <Flame
            className={`size-4 ${
              stats.urgentPiecesCount > 0
                ? "text-rose-600"
                : "text-muted-foreground"
            }`}
          />
          <span>
            <strong className="font-mono font-semibold text-foreground">
              {stats.urgentPiecesCount}
            </strong>{" "}
            Urgent {stats.urgentPiecesCount === 1 ? "Piece" : "Pieces"}
          </span>
        </Link>
      </div>

      {/* 8 Real-Data KPI Cards */}
      <KpiGrid stats={stats} />

      {/* 4 Prepared Chart Components */}
      <DashboardCharts charts={charts} />

      {/* Live Recent Orders & Urgent Watchlist */}
      <RecentOrdersPanel orders={recentOrders} urgentOrders={urgentOrders} />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-36 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Skeleton key={idx} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-60 rounded-2xl" />
        <Skeleton className="h-60 rounded-2xl" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
