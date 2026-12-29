"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Eye, ShoppingBag } from "lucide-react";
import type { RecentOrderSummary } from "@/types/crm";
import { formatAED, formatDubaiDate, getDeliveryCountdown } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
        const isClosedOrder =
          o.status === "SHIPPED" ||
          o.status === "DELIVERED" ||
          o.status === "CANCELLED";
        const countdown = isClosedOrder
          ? null
          : getDeliveryCountdown(o.expectedDeliveryDate);
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/orders/${o.id}`}
                className="font-mono text-xs font-semibold text-foreground hover:text-[#543825]"
              >
                {o.orderNumber}
              </Link>
              {!isClosedOrder && o.isUrgent && (
                <Badge variant="danger">URGENT</Badge>
              )}
              {o.customLabel &&
                !(
                  isClosedOrder &&
                  o.customLabel.trim().toLowerCase() === "top urgent"
                ) && <Badge variant="gold">{o.customLabel}</Badge>}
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
        <span className="font-mono font-semibold text-foreground tabular-nums">
          {formatAED(o.totalAmount)}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      className: "text-right",
      cell: (o) => (
        <Button
          asChild
          size="sm"
          variant="outline"
          className="h-8 rounded-lg px-3 text-xs border-[#D4C3BB] hover:bg-[#FAF2EE]"
        >
          <Link href={`/orders/${o.id}`}>
            <Eye className="size-3.5" />
            <span>View</span>
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Urgent & Scheduled Deliveries */}
      {urgentOrders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-[#B91C1C]" />
              <h2 className="text-base font-semibold text-foreground">
                Urgent &amp; Scheduled Deliveries
              </h2>
            </div>
            <span className="text-xs text-muted-foreground">
              {urgentOrders.length} upcoming deadline
              {urgentOrders.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {urgentOrders.map((o) => {
              const countdown = getDeliveryCountdown(o.expectedDeliveryDate);
              return (
                <Link
                  key={o.id}
                  href={`/orders/${o.id}`}
                  className={`rounded-xl border bg-card p-4 shadow-xs transition-colors flex flex-col justify-between gap-3 ${
                    o.isUrgent
                      ? "border-[#B91C1C]/30 hover:border-[#B91C1C]"
                      : "border-[#D4C3BB] hover:border-[#543825]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {o.orderNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {o.isUrgent && <Badge variant="danger">URGENT</Badge>}
                      {o.customLabel && (
                        <Badge variant="gold">{o.customLabel}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {o.customerName}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {o.emirate} · {o.status}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatAED(o.totalAmount)}
                      </p>
                      {countdown && (
                        <p
                          className={`text-xs font-medium ${
                            countdown.isUrgentSoon
                              ? "text-[#B91C1C]"
                              : "text-[#B45309]"
                          }`}
                        >
                          {countdown.label}
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent Orders Card */}
      <Card className="overflow-hidden border-[#D4C3BB]">
        <div className="flex flex-col gap-2 border-b border-border bg-[#FAF2EE]/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Recent Orders
            </h2>
            <p className="text-xs text-muted-foreground">
              Live database feed from Contessa CRM orders.
            </p>
          </div>
          <Link
            href="/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#543825] hover:underline"
          >
            <span>View All Orders</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="p-0 sm:p-4">
          <ResponsiveDataView
            data={orders}
            keyExtractor={(o) => o.id}
            columns={columns}
            emptyState={
              <EmptyState
                icon={ShoppingBag}
                title="No Orders Yet"
                description="Orders created in Contessa CRM will appear here automatically."
              />
            }
            renderMobileCard={(o) => {
              const isClosedOrder =
                o.status === "SHIPPED" ||
                o.status === "DELIVERED" ||
                o.status === "CANCELLED";
              const countdown = isClosedOrder
                ? null
                : getDeliveryCountdown(o.expectedDeliveryDate);
              return (
                <Link href={`/orders/${o.id}`} className="block px-3 py-1.5">
                  <Card className="border-[#D4C3BB]">
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {o.orderNumber}
                        </span>
                        <StatusBadge status={mapOrderStatus(o.status)} />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          {o.customerName} · {o.emirate}
                        </span>
                        <span className="font-mono font-semibold text-foreground">
                          {formatAED(o.totalAmount)}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDubaiDate(o.orderedAt)}
                        {countdown ? ` · ${countdown.label}` : ""}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            }}
          />
        </div>
      </Card>
    </div>
  );
}
