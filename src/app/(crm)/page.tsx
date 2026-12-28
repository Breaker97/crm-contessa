import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Flame, LayoutDashboard } from "lucide-react";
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
  const totalRevenueYtd = charts.monthlySales.reduce(
    (sum, p) => sum + p.value,
    0
  );

  return (
    <div className="space-y-6">
      {/* Executive Dashboard Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DBCE] text-[#53443A]">
            <LayoutDashboard className="size-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[22px]">
                Dashboard
              </h1>
              <span className="rounded-full bg-[#F5ECE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#50453E]">
                Contessa Collection
              </span>
              {!dbConnected && (
                <StatusBadge status="pending" label="Database Offline" />
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {todayLabel} · Asia/Dubai (GST)
            </p>
          </div>
        </div>

        <Link
          href="/orders"
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors self-start sm:self-auto ${
            stats.urgentPiecesCount > 0
              ? "border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B] hover:bg-rose-100"
              : "border-[#D4C3BB] bg-card text-muted-foreground hover:bg-[#FAF2EE]"
          }`}
        >
          <Flame className="size-4" />
          <span>
            {stats.urgentPiecesCount} Urgent{" "}
            {stats.urgentPiecesCount === 1 ? "Piece" : "Pieces"}
          </span>
        </Link>
      </div>

      {/* 4 Primary KPIs + 6-Counter Operations Strip */}
      <KpiGrid stats={stats} totalRevenueYtd={totalRevenueYtd} />

      {/* 4 Chart Cards (2x2 Grid) */}
      <DashboardCharts charts={charts} />

      {/* Urgent Watchlist & Live Recent Orders */}
      <RecentOrdersPanel orders={recentOrders} urgentOrders={urgentOrders} />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-60 rounded-xl" />
        <Skeleton className="h-60 rounded-xl" />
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
