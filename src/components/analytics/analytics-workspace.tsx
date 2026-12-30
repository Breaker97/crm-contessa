"use client";

import * as React from "react";
import {
  BarChart3,
  CreditCard,
  Download,
  LayoutGrid,
  MapPin,
  PieChart,
  Receipt,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { AnalyticsReportData } from "@/lib/services/analytics.service";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Select } from "@/components/ui/select";

type PresetKey = "Today" | "7D" | "14D" | "Month" | "YTD" | "All";

function toIsoDateKey(d: Date): string {
  const dubaiMs = d.getTime() + 4 * 60 * 60 * 1000;
  return new Date(dubaiMs).toISOString().slice(0, 10);
}

function getPresetRange(preset: PresetKey): { from: string; to: string } {
  const now = new Date();
  const today = toIsoDateKey(now);
  if (preset === "Today") return { from: today, to: today };
  if (preset === "7D") {
    const start = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    return { from: toIsoDateKey(start), to: today };
  }
  if (preset === "14D") {
    const start = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000);
    return { from: toIsoDateKey(start), to: today };
  }
  if (preset === "Month") {
    return { from: `${today.slice(0, 7)}-01`, to: today };
  }
  if (preset === "YTD") {
    return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
  return { from: "", to: "" };
}

function formatSourceLabel(src: string): string {
  if (src === "WHATSAPP") return "WhatsApp";
  if (src === "INSTAGRAM") return "Instagram";
  if (src === "DIRECT") return "Direct / Boutique";
  if (src === "WEBSITE") return "Website";
  if (src === "POPUP_EVENT") return "Pop-Up Event";
  return src;
}

function formatPaymentLabel(st: string): string {
  if (st === "PENDING") return "Pending (COD / Link)";
  if (st === "PARTIALLY_PAID") return "Partially Paid";
  if (st === "PAID") return "Paid in Full";
  if (st === "REFUNDED") return "Refunded";
  if (st === "FAILED") return "Failed";
  return st;
}

function getSourceBarColor(idx: number): string {
  if (idx === 0) return "bg-[#543825]";
  if (idx === 1) return "bg-[#6C5B51]";
  return "bg-[#264349]";
}

function getPaymentBarColor(st: string): string {
  if (st === "PAID") return "bg-[#15803D]";
  if (st === "PARTIALLY_PAID") return "bg-[#264349]";
  if (st === "PENDING") return "bg-[#B45309]";
  if (st === "REFUNDED" || st === "FAILED") return "bg-[#B91C1C]";
  return "bg-[#543825]";
}

export function AnalyticsWorkspace({
  initialReport,
}: {
  initialReport: AnalyticsReportData;
}) {
  const [report, setReport] =
    React.useState<AnalyticsReportData>(initialReport);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [channel, setChannel] = React.useState("ALL");
  const [activePreset, setActivePreset] = React.useState<PresetKey>("All");
  const [loading, setLoading] = React.useState(false);

  const [customizeOpen, setCustomizeOpen] = React.useState(false);
  const [visibleSections, setVisibleSections] = React.useState({
    kpis: true,
    trends: true,
    channels: true,
    vatEmirates: true,
    topProducts: true,
  });

  async function applyFilter(
    nextFrom: string,
    nextTo: string,
    nextChannel: string
  ) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextFrom) params.set("from", nextFrom);
      if (nextTo) params.set("to", nextTo);
      if (nextChannel && nextChannel !== "ALL") params.set("source", nextChannel);
      const res = await fetch(`/api/analytics?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.report) {
        setReport(data.report);
      }
    } finally {
      setLoading(false);
    }
  }

  function handlePresetClick(preset: PresetKey) {
    setActivePreset(preset);
    const range = getPresetRange(preset);
    setFrom(range.from);
    setTo(range.to);
    applyFilter(range.from, range.to, channel);
  }

  function handleExportCsv() {
    const params = new URLSearchParams({ format: "csv" });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (channel && channel !== "ALL") params.set("source", channel);
    window.location.href = `/api/analytics?${params.toString()}`;
  }

  const totalGross = Math.max(report.summary.grossSalesAed, 0);
  const collectedPct =
    totalGross > 0
      ? ((report.summary.netCollectedAed / totalGross) * 100).toFixed(1)
      : "0.0";
  const returnRatePct =
    totalGross > 0
      ? ((report.summary.totalRefundedAed / totalGross) * 100).toFixed(1)
      : "0";

  const sourceTotal = report.ordersBySource.reduce((s, r) => s + r.value, 0);
  const paymentTotal = report.paymentStatus.reduce((s, r) => s + r.value, 0);
  const emirateTotalRev = report.topEmirates.reduce((s, r) => s + r.revenue, 0);

  const sourceSubtext =
    report.ordersBySource.length > 0
      ? report.ordersBySource
          .slice(0, 3)
          .map((s) => `${s.value} ${formatSourceLabel(s.label).split(" ")[0]}`)
          .join(" · ")
      : "No orders in range";

  const activeRangeLabel =
    from && to
      ? `Showing: ${formatDubaiDate(`${from}T00:00:00Z`)} – ${formatDubaiDate(`${to}T00:00:00Z`)} (Asia/Dubai)`
      : from
        ? `Showing: From ${formatDubaiDate(`${from}T00:00:00Z`)} (Asia/Dubai)`
        : to
          ? `Showing: Up to ${formatDubaiDate(`${to}T00:00:00Z`)} (Asia/Dubai)`
          : "Showing: All Time (Asia/Dubai)";

  const dailyTotal = report.dailySales.reduce((s, d) => s + d.value, 0);
  const monthlyTotal = report.monthlySales.reduce((s, m) => s + m.value, 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DBCE] text-[#53443A]">
            <BarChart3 className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-foreground">
                Analytics &amp; Reports
              </h1>
              <span className="rounded-full bg-[#F5ECE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#50453E] whitespace-nowrap">
                Financial &amp; VAT
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Live AED sales performance, UAE 5% VAT summary, emirate breakdown,
              and CSV export.
            </p>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-2.5">
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full justify-center border-[#D4C3BB] bg-white text-xs hover:bg-[#FAF2EE] sm:w-auto sm:text-sm"
            onClick={() => setCustomizeOpen((v) => !v)}
          >
            <SlidersHorizontal className="size-4 shrink-0" />
            <span className="truncate">Customize</span>
          </Button>
          <Button
            type="button"
            className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
            onClick={handleExportCsv}
          >
            <Download className="size-4 shrink-0" />
            <span className="truncate">Export CSV</span>
          </Button>
        </div>
      </header>

      {/* Date Range & Quick Presets Toolbar */}
      <section className="rounded-2xl border border-[#D4C3BB] bg-white p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "All", label: "All Time" },
                { key: "Today", label: "Today" },
                { key: "7D", label: "Last 7 Days" },
                { key: "14D", label: "Last 14 Days" },
                { key: "Month", label: "This Month" },
                { key: "YTD", label: "Year to Date" },
              ] as { key: PresetKey; label: string }[]
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => handlePresetClick(p.key)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activePreset === p.key
                    ? "border-[#543825] bg-[#F3DBCE] text-[#53443A]"
                    : "border-[#D4C3BB] bg-white text-[#50453E] hover:bg-[#FAF2EE]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted-foreground">
            {activeRangeLabel}
          </span>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#E9E1DD] pt-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[#50453E]">
                From Date
              </span>
              <DateInput value={from} onChange={setFrom} />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[#50453E]">
                To Date
              </span>
              <DateInput value={to} onChange={setTo} />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[#50453E]">
                Channel
              </span>
              <Select
                aria-label="Filter by channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
              >
                <option value="ALL">All Channels</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="INSTAGRAM">Instagram</option>
                <option value="DIRECT">Direct / Boutique</option>
                <option value="WEBSITE">Website</option>
              </Select>
            </div>
          </div>

          <Button
            type="button"
            disabled={loading}
            className="h-10 bg-[#543825] px-5 text-white hover:bg-[#6E4F3A] whitespace-nowrap"
            onClick={() => applyFilter(from, to, channel)}
          >
            {loading ? "Updating..." : "Apply Range"}
          </Button>
        </div>
      </section>

      {/* Collapsible Customize Report Panel */}
      {customizeOpen && (
        <section className="rounded-2xl border border-[#D4C3BB] bg-[#FAF2EE] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LayoutGrid className="size-4 text-[#543825]" />
              <h2 className="text-sm font-semibold text-foreground">
                Customize Visible Report Sections
              </h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Toggle sections on or off before exporting
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "kpis", label: "Financial KPIs" },
                { key: "trends", label: "Daily & Monthly Sales" },
                { key: "channels", label: "Source & Payment Status" },
                { key: "vatEmirates", label: "UAE 5% VAT & Emirates" },
                { key: "topProducts", label: "Top Selling Garments" },
              ] as { key: keyof typeof visibleSections; label: string }[]
            ).map((sec) => (
              <label
                key={sec.key}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#D4C3BB] bg-white px-3 py-1.5 text-xs font-medium text-foreground"
              >
                <input
                  type="checkbox"
                  checked={visibleSections[sec.key]}
                  onChange={(e) =>
                    setVisibleSections((prev) => ({
                      ...prev,
                      [sec.key]: e.target.checked,
                    }))
                  }
                  className="size-3.5 rounded accent-[#543825]"
                />
                <span>{sec.label}</span>
              </label>
            ))}
          </div>
        </section>
      )}

      {/* 6-Card Financial KPI Strip */}
      {visibleSections.kpis && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <article className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-[#D4C3BB] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[#50453E]">
              <span>Gross Sales</span>
              <TrendingUp className="size-4 text-[#543825]" />
            </div>
            <div>
              <p className="font-mono text-[22px] font-semibold tabular-nums text-foreground">
                {formatAED(report.summary.grossSalesAed)}
              </p>
              <p className="text-xs text-muted-foreground">
                Includes {formatAED(report.summary.vatCollectedAed)} UAE VAT
              </p>
            </div>
          </article>

          <article className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-[#D4C3BB] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[#50453E]">
              <span>UAE VAT (5%)</span>
              <Receipt className="size-4 text-[#264349]" />
            </div>
            <div>
              <p className="font-mono text-[22px] font-semibold tabular-nums text-foreground">
                {formatAED(report.summary.vatCollectedAed)}
              </p>
              <p className="text-xs text-muted-foreground">
                Taxable base: {formatAED(report.summary.taxableBaseAed)}
              </p>
            </div>
          </article>

          <article className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-[#D4C3BB] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[#50453E]">
              <span>Net Collected</span>
              <Wallet className="size-4 text-[#15803D]" />
            </div>
            <div>
              <p className="font-mono text-[22px] font-semibold tabular-nums text-[#15803D]">
                {formatAED(report.summary.netCollectedAed)}
              </p>
              <p className="text-xs text-muted-foreground">
                {collectedPct}% collected · {formatAED(report.summary.pendingAed)}{" "}
                pending
              </p>
            </div>
          </article>

          <article className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-[#D4C3BB] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[#50453E]">
              <span>Orders</span>
              <ShoppingBag className="size-4 text-[#543825]" />
            </div>
            <div>
              <p className="font-mono text-[22px] font-semibold tabular-nums text-foreground">
                {report.summary.totalOrders}
              </p>
              <p className="text-xs text-muted-foreground">{sourceSubtext}</p>
            </div>
          </article>

          <article className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-[#D4C3BB] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[#50453E]">
              <span>Avg Order Value</span>
              <BarChart3 className="size-4 text-[#6C5B51]" />
            </div>
            <div>
              <p className="font-mono text-[22px] font-semibold tabular-nums text-foreground">
                {formatAED(report.summary.averageOrderValueAed)}
              </p>
              <p className="text-xs text-muted-foreground">
                Across {report.summary.totalUnitsSold} garment
                {report.summary.totalUnitsSold === 1 ? "" : "s"} sold
              </p>
            </div>
          </article>

          <article className="flex h-full flex-col justify-between gap-2 rounded-2xl border border-[#D4C3BB] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[#50453E]">
              <span>Refunded</span>
              <RotateCcw className="size-4 text-[#50453E]" />
            </div>
            <div>
              <p className="font-mono text-[22px] font-semibold tabular-nums text-foreground">
                {formatAED(report.summary.totalRefundedAed)}
              </p>
              <p className="text-xs text-muted-foreground">
                {returnRatePct}% return rate this period
              </p>
            </div>
          </article>
        </section>
      )}

      {/* Daily & Monthly Sales Trends */}
      {visibleSections.trends && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#D4C3BB] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Daily Sales (AED)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Last 14 active days · Asia/Dubai
                </p>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
                <TrendingUp className="size-4" />
              </div>
            </div>

            <div className="space-y-3">
              {report.dailySales.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No sales data in selected period.
                </p>
              ) : (
                report.dailySales.map((d) => {
                  const pct =
                    dailyTotal > 0 ? Math.round((d.value / dailyTotal) * 100) : 0;
                  return (
                    <div key={d.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-foreground tabular-nums">
                          {d.label}
                        </span>
                        <span className="font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                          {formatAED(d.value)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5ECE9]">
                        <div
                          className="h-full rounded-full bg-[#543825]"
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </article>

          <article className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#D4C3BB] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Monthly Sales (AED)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Revenue trend by month
                </p>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
                <BarChart3 className="size-4" />
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-3">
                {report.monthlySales.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No monthly sales data yet.
                  </p>
                ) : (
                  report.monthlySales.map((m) => {
                    const pct =
                      monthlyTotal > 0
                        ? Math.round((m.value / monthlyTotal) * 100)
                        : 0;
                    return (
                      <div key={m.label} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-foreground tabular-nums">
                            {m.label}
                          </span>
                          <span className="font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                            {formatAED(m.value)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5ECE9]">
                          <div
                            className="h-full rounded-full bg-[#543825]"
                            style={{ width: `${Math.max(pct, 2)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[#E9E1DD] pt-4">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Collected to Date
                  </p>
                  <p className="font-mono text-sm font-semibold text-[#15803D] tabular-nums">
                    {formatAED(report.summary.netCollectedAed)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">
                    Pending COD / Link
                  </p>
                  <p className="font-mono text-sm font-semibold text-[#B45309] tabular-nums">
                    {formatAED(report.summary.pendingAed)}
                  </p>
                </div>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Orders by Source & Payment Status */}
      {visibleSections.channels && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#D4C3BB] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Orders by Source
                </h2>
                <p className="text-xs text-muted-foreground">
                  WhatsApp, Instagram, Direct, Website
                </p>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
                <PieChart className="size-4" />
              </div>
            </div>

            <div className="space-y-3">
              {report.ordersBySource.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No orders yet.
                </p>
              ) : (
                report.ordersBySource.map((s, idx) => {
                  const pct =
                    sourceTotal > 0
                      ? Math.round((s.value / sourceTotal) * 100)
                      : 0;
                  return (
                    <div key={s.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">
                          {formatSourceLabel(s.label)}
                        </span>
                        <span className="font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                          {s.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5ECE9]">
                        <div
                          className={`h-full rounded-full ${getSourceBarColor(idx)}`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </article>

          <article className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#D4C3BB] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Payment Status
                </h2>
                <p className="text-xs text-muted-foreground">
                  Paid, Partially Paid, Pending &amp; Refunded
                </p>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
                <CreditCard className="size-4" />
              </div>
            </div>

            <div className="space-y-3">
              {report.paymentStatus.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No payment records yet.
                </p>
              ) : (
                report.paymentStatus.map((p) => {
                  const pct =
                    paymentTotal > 0
                      ? Math.round((p.value / paymentTotal) * 100)
                      : 0;
                  return (
                    <div key={p.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">
                          {formatPaymentLabel(p.label)}
                        </span>
                        <span className="font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                          {p.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5ECE9]">
                        <div
                          className={`h-full rounded-full ${getPaymentBarColor(p.label)}`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </article>
        </section>
      )}

      {/* UAE 5% VAT Summary & Emirate Breakdown */}
      {visibleSections.vatEmirates && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#D4C3BB] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  UAE 5% VAT Summary
                </h2>
                <p className="text-xs text-muted-foreground">
                  Federal Tax Authority (FTA) return breakdown
                </p>
              </div>
              <span className="rounded-full bg-[#F5ECE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#50453E] whitespace-nowrap">
                5% Incl.
              </span>
            </div>

            <dl className="divide-y divide-[#E9E1DD]">
              <div className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <dt className="text-muted-foreground">
                  Standard-Rated Supplies (Excl. VAT)
                </dt>
                <dd className="font-mono font-medium text-foreground tabular-nums whitespace-nowrap">
                  {formatAED(report.summary.taxableBaseAed)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <dt className="text-muted-foreground">Output VAT (5%)</dt>
                <dd className="font-mono font-semibold text-[#543825] tabular-nums whitespace-nowrap">
                  {formatAED(report.summary.vatCollectedAed)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <dt className="text-muted-foreground">
                  Shipping / Delivery Charges
                </dt>
                <dd className="font-mono font-medium text-foreground tabular-nums whitespace-nowrap">
                  {formatAED(report.summary.shippingTotalAed)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 pt-3 text-sm font-semibold">
                <dt className="text-foreground">Gross Invoiced Total</dt>
                <dd className="font-mono text-foreground tabular-nums whitespace-nowrap">
                  {formatAED(report.summary.grossSalesAed)}
                </dd>
              </div>
            </dl>
          </article>

          <article className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#D4C3BB] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Emirate Breakdown
                </h2>
                <p className="text-xs text-muted-foreground">
                  Order volume &amp; revenue by delivery emirate
                </p>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
                <MapPin className="size-4" />
              </div>
            </div>

            <div className="space-y-3">
              {report.topEmirates.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No delivery data yet.
                </p>
              ) : (
                report.topEmirates.map((e, idx) => {
                  const pct =
                    emirateTotalRev > 0
                      ? Math.round((e.revenue / emirateTotalRev) * 100)
                      : 0;
                  return (
                    <div key={e.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">
                          {e.label} ({e.value} order{e.value === 1 ? "" : "s"})
                        </span>
                        <span className="font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                          {formatAED(e.revenue)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5ECE9]">
                        <div
                          className={`h-full rounded-full ${getSourceBarColor(idx)}`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </article>
        </section>
      )}

      {/* Top Selling Garments Table */}
      {visibleSections.topProducts && (
        <section className="overflow-hidden rounded-2xl border border-[#D4C3BB] bg-white shadow-xs">
          <div className="flex flex-col gap-1 border-b border-[#E9E1DD] bg-[#FAF2EE]/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Top Selling Garments
              </h2>
              <p className="text-xs text-muted-foreground">
                Best-performing abayas &amp; thobs in selected range
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {report.summary.totalUnitsSold} total garment
              {report.summary.totalUnitsSold === 1 ? "" : "s"} sold
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E9E1DD] bg-[#FAF2EE]/40 text-[11px] font-semibold uppercase tracking-wider text-[#50453E]">
                  <th className="px-5 py-3">Garment</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3 text-right">Units Sold</th>
                  <th className="px-5 py-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E1DD] text-sm">
                {report.topProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-8 text-center text-xs text-muted-foreground"
                    >
                      No product sales data yet.
                    </td>
                  </tr>
                ) : (
                  report.topProducts.map((p) => (
                    <tr
                      key={p.title}
                      className="transition-colors hover:bg-[#FAF2EE]/40"
                    >
                      <td className="px-5 py-3.5 font-semibold text-foreground">
                        {p.title}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                        {p.sku ?? "—"}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-foreground">
                        {p.units}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-medium tabular-nums text-foreground whitespace-nowrap">
                        {formatAED(p.revenue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
