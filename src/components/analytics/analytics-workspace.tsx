"use client";

import * as React from "react";
import {
  BarChart3,
  Download,
  MapPin,
  Receipt,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { AnalyticsReportData } from "@/lib/services/analytics.service";
import { formatAED } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/crm/page-header";
import { StatCard } from "@/components/crm/stat-card";
import { DateRangeFilter } from "@/components/crm/date-range-filter";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";

export function AnalyticsWorkspace({
  initialReport,
}: {
  initialReport: AnalyticsReportData;
}) {
  const [report, setReport] = React.useState<AnalyticsReportData>(initialReport);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function applyFilter(nextFrom: string, nextTo: string) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextFrom) params.set("from", nextFrom);
      if (nextTo) params.set("to", nextTo);
      const res = await fetch(`/api/analytics?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.report) {
        setReport(data.report);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleExportCsv() {
    const params = new URLSearchParams({ format: "csv" });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    window.location.href = `/api/analytics?${params.toString()}`;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reports"
        description="Live AED sales performance, UAE 5% VAT summary, emirate breakdown, and CSV export."
        actions={
          <Button type="button" variant="outline" onClick={handleExportCsv}>
            <Download className="size-4" />
            <span>Export CSV</span>
          </Button>
        }
      />

      {/* Date Range Filter */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 max-w-md">
            <DateRangeFilter
              from={from}
              to={to}
              onFromChange={setFrom}
              onToChange={setTo}
            />
          </div>
          <div className="flex gap-2">
            {(from || to) && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFrom("");
                  setTo("");
                  applyFilter("", "");
                }}
              >
                Reset
              </Button>
            )}
            <Button
              type="button"
              disabled={loading}
              onClick={() => applyFilter(from, to)}
            >
              {loading ? "Updating..." : "Apply Range"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 6 Financial & Order KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
        <StatCard
          title="Gross Sales"
          value={formatAED(report.summary.grossSalesAed)}
          icon={TrendingUp}
          accent
        />
        <StatCard
          title="UAE VAT (5%)"
          value={formatAED(report.summary.vatCollectedAed)}
          icon={Receipt}
        />
        <StatCard
          title="Net Collected"
          value={formatAED(report.summary.netCollectedAed)}
          icon={Wallet}
        />
        <StatCard
          title="Orders"
          value={String(report.summary.totalOrders)}
          icon={ShoppingBag}
        />
        <StatCard
          title="Avg Order Value"
          value={formatAED(report.summary.averageOrderValueAed)}
          icon={BarChart3}
        />
        <StatCard
          title="Refunded"
          value={formatAED(report.summary.totalRefundedAed)}
          icon={RotateCcw}
        />
      </div>

      {/* 4 Charts */}
      <DashboardCharts
        charts={{
          dailySales: report.dailySales.map((d) => ({
            label: d.label,
            value: d.value,
          })),
          monthlySales: report.monthlySales.map((m) => ({
            label: m.label,
            value: m.value,
          })),
          ordersBySource: report.ordersBySource,
          paymentStatus: report.paymentStatus,
        }}
      />

      {/* Top Emirates & Top Garments */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="size-4 text-brand-gold-deep" />
              Sales by Emirate / Region
            </CardTitle>
            <CardDescription>Orders and AED revenue by destination</CardDescription>
          </CardHeader>
          <CardContent>
            {report.topEmirates.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                No regional sales data yet.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {report.topEmirates.map((e) => (
                  <div
                    key={e.label}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium text-foreground">{e.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.value} order{e.value === 1 ? "" : "s"}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-foreground">
                      {formatAED(e.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Selling Garments</CardTitle>
            <CardDescription>Ranked by AED revenue</CardDescription>
          </CardHeader>
          <CardContent>
            {report.topProducts.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                No product sales data yet.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {report.topProducts.map((p) => (
                  <div
                    key={p.title}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="font-medium text-foreground truncate">
                        {p.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {p.units} unit{p.units === 1 ? "" : "s"} sold
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-foreground shrink-0">
                      {formatAED(p.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
