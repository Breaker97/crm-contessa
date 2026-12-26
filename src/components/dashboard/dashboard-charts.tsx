import { BarChart3, CreditCard, PieChart, TrendingUp } from "lucide-react";
import type { ChartSeriesPoint, DashboardChartsData } from "@/types/crm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function ChartEmptyOverlay({ message }: { message: string }) {
  return (
    <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-4 text-center">
      <div className="flex items-end gap-1.5 opacity-35 mb-3">
        <span className="h-5 w-2.5 rounded-t bg-brand-gold" />
        <span className="h-9 w-2.5 rounded-t bg-brand-gold" />
        <span className="h-7 w-2.5 rounded-t bg-brand-gold" />
        <span className="h-12 w-2.5 rounded-t bg-brand-gold" />
        <span className="h-8 w-2.5 rounded-t bg-brand-gold" />
      </div>
      <p className="text-xs font-medium text-muted-foreground">{message}</p>
    </div>
  );
}

function HorizontalBreakdown({
  points,
  emptyMessage,
}: {
  points: ChartSeriesPoint[];
  emptyMessage: string;
}) {
  if (points.length === 0) {
    return <ChartEmptyOverlay message={emptyMessage} />;
  }

  const total = points.reduce((sum, p) => sum + p.value, 0) || 1;
  return (
    <div className="space-y-3 py-2">
      {points.map((point) => {
        const pct = Math.round((point.value / total) * 100);
        return (
          <div key={point.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">{point.label}</span>
              <span className="font-mono text-muted-foreground">
                {point.value} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-brand-gold transition-all"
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
    <div className="grid gap-4 md:grid-cols-2">
      {/* 1. Daily Sales */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle>Daily Sales (AED)</CardTitle>
            <CardDescription>Last 14 days · Asia/Dubai</CardDescription>
          </div>
          <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-brand-gold-deep">
            <TrendingUp className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <HorizontalBreakdown
            points={charts.dailySales}
            emptyMessage="Daily sales will populate automatically as orders are recorded."
          />
        </CardContent>
      </Card>

      {/* 2. Monthly Sales */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle>Monthly Sales (AED)</CardTitle>
            <CardDescription>Year-to-date revenue trend</CardDescription>
          </div>
          <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-foreground">
            <BarChart3 className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <HorizontalBreakdown
            points={charts.monthlySales}
            emptyMessage="Monthly revenue rollups will appear once orders are created."
          />
        </CardContent>
      </Card>

      {/* 3. Orders by Source */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle>Orders by Source</CardTitle>
            <CardDescription>WhatsApp, Instagram, Direct, Website</CardDescription>
          </div>
          <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-foreground">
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
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle>Payment Status</CardTitle>
            <CardDescription>Paid, Pending, COD &amp; Refunded</CardDescription>
          </div>
          <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-foreground">
            <CreditCard className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <HorizontalBreakdown
            points={charts.paymentStatus}
            emptyMessage="No payment records yet."
          />
        </CardContent>
      </Card>
    </div>
  );
}
