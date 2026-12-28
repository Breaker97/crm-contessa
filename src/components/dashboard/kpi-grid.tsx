import {
  Banknote,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Flame,
  Scissors,
  Shirt,
  ShoppingBag,
  Users,
} from "lucide-react";
import type { DashboardStats } from "@/types/crm";
import { Card, CardContent } from "@/components/ui/card";
import { formatAED } from "@/lib/utils";

interface KpiGridProps {
  stats: DashboardStats;
  totalRevenueYtd?: number;
}

export function KpiGrid({ stats, totalRevenueYtd = 0 }: KpiGridProps) {
  const avgOrder =
    stats.totalOrders > 0 ? totalRevenueYtd / stats.totalOrders : 0;

  const opsCounters = [
    {
      label: "Total Orders",
      value: stats.totalOrders,
      hint: "All CRM orders",
      icon: ShoppingBag,
      iconClass: "text-[#543825]",
    },
    {
      label: "Processing",
      value: stats.processingOrders,
      hint: "Confirmed & tailoring",
      icon: Scissors,
      iconClass: "text-[#6C5B51]",
    },
    {
      label: "Delivered",
      value: stats.deliveredOrders,
      hint: "Completed deliveries",
      icon: CheckCircle2,
      iconClass: "text-[#15803D]",
    },
    {
      label: "Customers",
      value: stats.totalCustomers,
      hint: "UAE & GCC profiles",
      icon: Users,
      iconClass: "text-[#543825]",
    },
    {
      label: "Products",
      value: stats.totalProducts,
      hint: "Active catalogue",
      icon: Shirt,
      iconClass: "text-[#6C5B51]",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Primary KPI Strip (4 high-signal cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-[#D4C3BB] bg-card">
          <CardContent className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Revenue (YTD)</span>
              <Banknote className="size-4 text-[#15803D]" />
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                {formatAED(totalRevenueYtd)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {stats.totalOrders} order{stats.totalOrders === 1 ? "" : "s"} ·
                Avg {formatAED(avgOrder)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#D4C3BB] bg-card">
          <CardContent className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Urgent Pieces</span>
              <Flame className="size-4 text-[#B91C1C]" />
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#B91C1C]">
                {stats.urgentPiecesCount}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {stats.urgentOrdersCount} active urgent order
                {stats.urgentOrdersCount === 1 ? "" : "s"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#D4C3BB] bg-card">
          <CardContent className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Pending Payments</span>
              <CreditCard className="size-4 text-[#B45309]" />
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#B45309]">
                {stats.pendingPayments}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Awaiting settlement
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#D4C3BB] bg-card">
          <CardContent className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Today&apos;s Orders</span>
              <CalendarCheck className="size-4 text-[#543825]" />
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                {stats.todaysOrders}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Dubai time (GST)
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Atelier Operations & Catalogue Snapshot (6 compact counters) */}
      <div className="rounded-xl border border-[#D4C3BB] bg-card shadow-xs overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#D4C3BB]/70">
          {opsCounters.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="p-4 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                    {item.label}
                  </span>
                  <Icon className={`size-4 shrink-0 ${item.iconClass}`} />
                </div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {item.value}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {item.hint}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
