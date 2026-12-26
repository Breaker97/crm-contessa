"use client";

import Link from "next/link";
import { AlertTriangle, ShoppingBag } from "lucide-react";
import type { RecentOrderSummary } from "@/types/crm";
import { formatAED, formatDubaiDate, getDeliveryCountdown } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/crm/empty-state";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { StatusBadge, type StatusTone } from "@/components/crm/status-badge";

function mapOrderStatus(status: string): StatusTone {
  switch (status) {
    case "DELIVERED":
      return "delivered";
    case "SHIPPED":
    case "READY_TO_SHIP":
      return "shipped";
    case "TAILORING":
      return "tailoring";
    case "PROCESSING":
    case "CONFIRMED":
      return "processing";
    case "CANCELLED":
      return "cancelled";
    default:
      return "pending";
  }
}

export function RecentOrdersPanel({
  orders,
  urgentOrders = [],
}: {
  orders: RecentOrderSummary[];
  urgentOrders?: RecentOrderSummary[];
}) {
  const columns: ColumnDef<RecentOrderSummary>[] = [
    {
      key: "orderNumber",
      header: "Order",
      cell: (o) => {
        const countdown = getDeliveryCountdown(o.expectedDeliveryDate);
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/orders/${o.id}`}
                className="font-mono text-xs font-semibold text-foreground hover:text-brand-gold-deep"
              >
                {o.orderNumber}
              </Link>
              {o.isUrgent && <Badge variant="danger">URGENT</Badge>}
              {o.customLabel && <Badge variant="gold">{o.customLabel}</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatDubaiDate(o.orderedAt)}
              {countdown ? ` · ${countdown.label}` : ""}
            </p>
          </div>
        );
      },
    },
    {
      key: "customer",
      header: "Customer",
      cell: (o) => (
        <div>
          <p className="font-medium text-foreground">{o.customerName}</p>
          <p className="text-xs text-muted-foreground">{o.emirate}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Order Status",
      cell: (o) => <StatusBadge status={mapOrderStatus(o.status)} />,
    },
    {
      key: "total",
      header: "Total",
      className: "text-right",
      cell: (o) => (
        <span className="font-mono font-semibold text-foreground">
          {formatAED(o.totalAmount)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {urgentOrders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-rose-600" />
            <h2 className="text-base font-semibold text-foreground">
              Urgent &amp; Scheduled Deliveries
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {urgentOrders.map((o) => {
              const countdown = getDeliveryCountdown(o.expectedDeliveryDate);
              return (
                <Link key={o.id} href={`/orders/${o.id}`} className="block">
                  <Card className="border-rose-200 bg-rose-50/30 transition-colors hover:border-rose-400">
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {o.orderNumber}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {o.isUrgent && <Badge variant="danger">URGENT</Badge>}
                          {o.customLabel && (
                            <Badge variant="gold">{o.customLabel}</Badge>
                          )}
                        </div>
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {o.customerName}
                      </p>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-medium text-rose-700">
                          {countdown?.label ?? "Urgent Priority"}
                        </span>
                        <span className="font-mono font-semibold">
                          {formatAED(o.totalAmount)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Recent Orders
          </h2>
          <p className="text-xs text-muted-foreground">
            Live database feed from Contessa CRM orders.
          </p>
        </div>

        <ResponsiveDataView
          data={orders}
          keyExtractor={(o) => o.id}
          columns={columns}
          emptyState={
            <EmptyState
              icon={ShoppingBag}
              title="No Orders Recorded Yet"
              description="Your database is connected and ready. Orders created will appear here in real time."
            />
          }
          renderMobileCard={(o) => {
            const countdown = getDeliveryCountdown(o.expectedDeliveryDate);
            return (
              <Link href={`/orders/${o.id}`} className="block">
                <Card className={o.isUrgent ? "border-rose-300" : ""}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-mono text-xs font-semibold text-foreground">
                            {o.orderNumber}
                          </p>
                          {o.isUrgent && <Badge variant="danger">URGENT</Badge>}
                          {o.customLabel && (
                            <Badge variant="gold">{o.customLabel}</Badge>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-foreground mt-0.5">
                          {o.customerName}
                        </p>
                      </div>
                      <StatusBadge status={mapOrderStatus(o.status)} />
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                      <span className="text-muted-foreground">
                        {o.emirate}
                        {countdown
                          ? ` · ${countdown.label}`
                          : ` · ${formatDubaiDate(o.orderedAt)}`}
                      </span>
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {formatAED(o.totalAmount)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          }}
        />
      </section>
    </div>
  );
}
