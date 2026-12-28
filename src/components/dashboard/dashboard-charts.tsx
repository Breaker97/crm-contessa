import { BarChart3, PieChart, TrendingUp, Wallet } from "lucide-react";
import type { ChartSeriesPoint, DashboardChartsData } from "@/types/crm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatAED } from "@/lib/utils";

function ChartEmptyOverlay({ message }: { message: string }) {
  return (
    <div className="flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-[#D4C3BB] bg-[#FAF2EE]/50 px-4 text-center">
      <div className="flex items-end gap-1.5 opacity-35 mb-2.5">
        <span className="h-4 w-2.5 rounded-t bg-[#543825]" />
        <span className="h-8 w-2.5 rounded-t bg-[#543825]" />
        <span className="h-6 w-2.5 rounded-t bg-[#543825]" />
        <span className="h-10 w-2.5 rounded-t bg-[#543825]" />
      </div>
      <p className="text-xs font-medium text-muted-foreground">{message}</p>
    </div>
  );
}

function HorizontalBreakdown({
  points,
  emptyMessage,
  isCurrency = false,
  barClass = "bg-[#543825]",
}: {
  points: ChartSeriesPoint[];
  emptyMessage: string;
  isCurrency?: boolean;
  barClass?: string;
}) {
  if (points.length === 0) {
    return <ChartEmptyOverlay message={emptyMessage} />;
  }

  const total = points.reduce((sum, p) => sum + p.value, 0) || 1;
  return (
    <div className="space-y-3 py-1">
      {points.map((point) => {
        const pct = Math.round((point.value / total) * 100);
        return (
          <div key={point.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-mono text-foreground">{point.label}</span>
              <span className="font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                {isCurrency ? formatAED(point.value) : point.value} ({pct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5ECE9]">
              <div
                className={`h-full rounded-full transition-all ${barClass}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DashboardCharts({ charts }: { charts: DashboardChartsData }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* 1. Daily Sales */}
      <Card className="border-[#D4C3BB]">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Daily Sales (AED)</CardTitle>
            <CardDescription>Last 14 days · Asia/Dubai</CardDescription>
          </div>
          <span className="flex size-9 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
            <TrendingUp className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <HorizontalBreakdown
            points={charts.dailySales}
            isCurrency
            emptyMessage="Daily sales will populate automatically as orders are recorded."
          />
        </CardContent>
      </Card>

      {/* 2. Monthly Sales */}
      <Card className="border-[#D4C3BB]">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Monthly Sales (AED)</CardTitle>
            <CardDescription>Year-to-date revenue trend</CardDescription>
          </div>
          <span className="flex size-9 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
            <BarChart3 className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <HorizontalBreakdown
            points={charts.monthlySales}
            isCurrency
            emptyMessage="Monthly revenue rollups will appear once orders are created."
          />
        </CardContent>
      </Card>

      {/* 3. Orders by Source */}
      <Card className="border-[#D4C3BB]">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Orders by Source</CardTitle>
            <CardDescription>
              WhatsApp, Instagram, Direct, Website
            </CardDescription>
          </div>
          <span className="flex size-9 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
            <PieChart className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <HorizontalBreakdown
            points={charts.ordersBySource}
            emptyMessage="No order source data yet."
          />
        </CardContent>
      </Card>

      {/* 4. Payment Status */}
      <Card className="border-[#D4C3BB]">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Payment Status</CardTitle>
            <CardDescription>Paid, Pending, COD &amp; Refunded</CardDescription>
          </div>
          <span className="flex size-9 items-center justify-center rounded-lg bg-[#F5ECE9] text-[#543825]">
            <Wallet className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <HorizontalBreakdown
            points={charts.paymentStatus}
            barClass="bg-[#B45309]"
            emptyMessage="Payment status breakdown will appear with live orders."
          />
        </CardContent>
      </Card>
    </div>
  );
}
