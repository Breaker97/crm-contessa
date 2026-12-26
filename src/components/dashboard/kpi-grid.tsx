import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  Flame,
  PackageCheck,
  Scissors,
  Shirt,
  ShoppingBag,
  Users,
} from "lucide-react";
import type { DashboardStats } from "@/types/crm";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface KpiGridProps {
  stats: DashboardStats;
}

export function KpiGrid({ stats }: KpiGridProps) {
  const cards = [
    {
      title: "Urgent Pieces",
      value: stats.urgentPiecesCount,
      hint: `${stats.urgentOrdersCount} active urgent order${stats.urgentOrdersCount === 1 ? "" : "s"}`,
      icon: Flame,
      tone: stats.urgentPiecesCount > 0 ? ("danger" as const) : undefined,
    },
    {
      title: "Total Orders",
      value: stats.totalOrders,
      hint: "All CRM orders",
      icon: ShoppingBag,
      accent: true,
    },
    {
      title: "Today's Orders",
      value: stats.todaysOrders,
      hint: "Dubai time",
      icon: CalendarCheck,
    },
    {
      title: "Total Customers",
      value: stats.totalCustomers,
      hint: "UAE & GCC profiles",
      icon: Users,
    },
    {
      title: "Total Products",
      value: stats.totalProducts,
      hint: "Active catalogue",
      icon: Shirt,
    },
    {
      title: "Pending Payments",
      value: stats.pendingPayments,
      hint: "Awaiting settlement",
      icon: CreditCard,
      tone: "warning" as const,
    },
    {
      title: "Processing Orders",
      value: stats.processingOrders,
      hint: "Confirmed & tailoring",
      icon: Scissors,
    },
    {
      title: "Ready to Ship",
      value: stats.readyToShip,
      hint: "Awaiting courier",
      icon: PackageCheck,
      tone: "info" as const,
    },
    {
      title: "Delivered Orders",
      value: stats.deliveredOrders,
      hint: "Completed deliveries",
      icon: CheckCircle2,
      tone: "success" as const,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
      {cards.map((item) => {
        const Icon = item.icon;
        return (
          <Card
            key={item.title}
            className={cn(
              "group relative overflow-hidden transition-all hover:shadow-sm hover:border-brand-gold/40",
              item.accent && "border-brand-gold/35 bg-gradient-to-br from-card to-accent/45"
            )}
          >
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                    {item.title}
                  </p>
                  <p className="font-mono text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {item.value}
                  </p>
                </div>
                <div
                  className={cn(
                    "flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
                    item.accent
                      ? "border-brand-gold/30 bg-brand-gold/10 text-brand-gold-deep"
                      : item.tone === "danger"
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : item.tone === "warning"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : item.tone === "info"
                            ? "border-sky-200 bg-sky-50 text-sky-700"
                            : item.tone === "success"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-border bg-secondary/60 text-foreground"
                  )}
                >
                  <Icon className="size-4 sm:size-5" />
                </div>
              </div>
              <p className="mt-2.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock className="size-3 opacity-60" />
                <span className="truncate">{item.hint}</span>
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
