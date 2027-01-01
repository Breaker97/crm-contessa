"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flame,
  RefreshCw,
  Search,
  Store,
  Wallet,
} from "lucide-react";
import {
  formatAED,
  formatDubaiDate,
  formatDubaiDateTime,
  formatShopifyRelativeDateTime,
  getDeliveryCountdown,
} from "@/lib/utils";
import type { ShopifyOrderDTO } from "@/lib/services/shopify-order.service";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/crm/empty-state";
import { PageHeader } from "@/components/crm/page-header";
import { Pagination } from "@/components/crm/pagination";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { StatusBadge } from "@/components/crm/status-badge";
import { isFeeLineItem } from "@/lib/export-tailor-order";
import { InternationalOrderBadge } from "@/components/shopify-orders/international-badge";

interface ShopifyOrdersWorkspaceProps {
  initialItems: ShopifyOrderDTO[];
  initialCounts: { unfulfilled: number; fulfilled: number };
  initialTotal: number;
  initialTotalPages: number;
}

function summarizeItems(order: ShopifyOrderDTO): string {
  if (order.lineItems.length === 0) return "No items";
  const filtered = order.lineItems.filter((li) => !isFeeLineItem(li.title));
  const list = filtered.length > 0 ? filtered : order.lineItems;
  return list.map((li) => `${li.title} ×${li.quantity}`).join(", ");
}

function isEffectiveUrgent(order: ShopifyOrderDTO): boolean {
  return (
    order.isUrgent ||
    Boolean(order.customLabel?.toLowerCase().includes("urgent")) ||
    Boolean(order.tags?.toLowerCase().includes("urgent"))
  );
}

export function ShopifyOrdersWorkspace({
  initialItems,
  initialCounts,
  initialTotal,
  initialTotalPages,
}: ShopifyOrdersWorkspaceProps) {
  const { toast } = useToast();
  const [tab, setTab] = React.useState<"unfulfilled" | "fulfilled">(
    "unfulfilled"
  );
  const [items, setItems] = React.useState<ShopifyOrderDTO[]>(initialItems);
  const [counts, setCounts] = React.useState(initialCounts);
  const [page, setPage] = React.useState(1);
  const [total, setTotal] = React.useState(initialTotal);
  const [totalPages, setTotalPages] = React.useState(initialTotalPages);
  const [search, setSearch] = React.useState("");
  const [urgentOnly, setUrgentOnly] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [showVolume, setShowVolume] = React.useState(false);

  const fetchOrders = React.useCallback(
    async (
      nextTab: "unfulfilled" | "fulfilled",
      q: string,
      nextPage: number
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          tab: nextTab,
          page: String(nextPage),
          pageSize: "50",
        });
        if (q.trim()) params.set("search", q.trim());
        const res = await fetch(`/api/shopify-orders?${params.toString()}`);
        const data = await res.json();
        if (res.ok && data.ok) {
          setItems(data.items ?? []);
          if (data.counts) setCounts(data.counts);
          if (typeof data.total === "number") setTotal(data.total);
          if (typeof data.totalPages === "number") setTotalPages(data.totalPages);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const didMountRef = React.useRef(false);
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetchOrders(tab, search, page);
    }, 250);
    return () => clearTimeout(timer);
  }, [tab, search, page, fetchOrders]);

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/shopify-orders/sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Shopify Sync Failed",
          description:
            data.error ??
            `Sync stopped (HTTP ${res.status}). Please try again.`,
        });
        return;
      }
      toast({
        tone: "success",
        title: "Shopify Orders Synced",
        description: `${data.fetched ?? 0} unfulfilled · ${data.created ?? 0} new · ${data.movedToFulfilled ?? 0} moved to Fulfilled · ${data.prunedExpired ?? 0} expired removed.`,
      });
      setPage(1);
      await fetchOrders(tab, search, 1);
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to reach Shopify order sync endpoint.",
      });
    } finally {
      setSyncing(false);
    }
  }

  const displayedItems = React.useMemo(() => {
    if (!urgentOnly) return items;
    return items.filter(isEffectiveUrgent);
  }, [items, urgentOnly]);

  const listVolume = React.useMemo(
    () => items.reduce((sum, o) => sum + o.totalPrice, 0),
    [items]
  );

  const urgentCount = React.useMemo(
    () =>
      items.filter((o) => o.status === "UNFULFILLED" && isEffectiveUrgent(o))
        .length,
    [items]
  );

  const columns: ColumnDef<ShopifyOrderDTO>[] = [
    {
      key: "order",
      header: "Order",
      cell: (o) => {
        const showUrgent = o.status === "UNFULFILLED" && isEffectiveUrgent(o);
        const countdown =
          o.status === "UNFULFILLED" && o.expectedDeliveryDate
            ? getDeliveryCountdown(o.expectedDeliveryDate)
            : null;
        return (
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/shopify-orders/${o.id}`}
                className="font-mono text-sm font-bold text-foreground hover:text-[#543825] hover:underline"
              >
                {o.orderNumber}
              </Link>
              {showUrgent && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                  <Flame className="size-2.5" />
                  {o.customLabel || "Top Urgent"}
                </span>
              )}
              {!showUrgent && o.customLabel && (
                <span className="inline-flex items-center rounded-full border border-[#D4C3BB] bg-[#FAF2EE] px-2 py-0.5 text-[10px] font-semibold text-[#543825]">
                  {o.customLabel}
                </span>
              )}
              <InternationalOrderBadge country={o.shippingAddress?.country} />
            </div>
            <p className="text-[11px] text-muted-foreground">
              <span
                title={formatDubaiDateTime(o.orderedAt)}
                suppressHydrationWarning
              >
                {formatShopifyRelativeDateTime(o.orderedAt)}
              </span>
              {countdown && (
                <>
                  {" · "}
                  <span
                    className={
                      countdown.isUrgentSoon || countdown.daysRemaining <= 2
                        ? "font-semibold text-rose-600"
                        : ""
                    }
                  >
                    Due {formatDubaiDate(o.expectedDeliveryDate!)} (
                    {countdown.label})
                  </span>
                </>
              )}
            </p>
          </div>
        );
      },
    },
    {
      key: "customer",
      header: "Customer",
      cell: (o) => (
        <div className="space-y-0.5">
          <p className="font-semibold text-foreground">{o.customerName}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {o.customerPhone || o.customerEmail || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (o) => (
        <StatusBadge
          status={o.status === "FULFILLED" ? "delivered" : "pending"}
          label={o.status === "FULFILLED" ? "FULFILLED" : "UNFULFILLED"}
        />
      ),
    },
    {
      key: "items",
      header: "Items",
      cell: (o) => (
        <p className="max-w-[260px] truncate text-xs text-muted-foreground">
          {summarizeItems(o)}
        </p>
      ),
    },
    {
      key: "total",
      header: "Total",
      className: "text-right",
      cell: (o) => (
        <div className="text-right space-y-0.5">
          <p className="font-mono text-sm font-bold tabular-nums text-foreground">
            {formatAED(o.totalPrice)}
          </p>
          <p
            className={`text-[10px] font-semibold uppercase ${o.financialStatus?.toLowerCase() === "paid"
                ? "text-[#15803D]"
                : "text-muted-foreground"
              }`}
          >
            {o.financialStatus || "PENDING"}
          </p>
        </div>
      ),
    },
    {
      key: "view",
      header: "",
      className: "text-right",
      cell: (o) => (
        <Button
          asChild
          size="sm"
          variant="outline"
          className="h-8 rounded-lg border-[#D4C3BB] px-3 text-xs hover:bg-[#FAF2EE]"
        >
          <Link href={`/shopify-orders/${o.id}`}>
            <Eye className="size-3.5" />
            <span>View</span>
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Shopify Orders"
        description="Read-only queue of unfulfilled Shopify orders. Fulfilled orders stay for 30 days then auto-delete."
        actions={
          <Button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
          >
            <RefreshCw
              className={`size-4 shrink-0 ${syncing ? "animate-spin" : ""}`}
            />
            <span>{syncing ? "Syncing..." : "Sync Shopify Orders"}</span>
          </Button>
        }
      />

      {/* 3 Compact KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Unfulfilled</span>
              <Clock className="size-3.5 sm:size-4 shrink-0 text-[#B45309]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-bold tabular-nums text-foreground">
              {counts.unfulfilled}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {urgentCount} urgent on page
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Fulfilled (30D)</span>
              <CheckCircle2 className="size-3.5 sm:size-4 shrink-0 text-[#15803D]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-bold tabular-nums text-foreground">
              {counts.fulfilled}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              Auto-clears after 30d
            </p>
          </CardContent>
        </Card>

        <Card className="col-span-2 overflow-hidden border-[#D4C3BB] bg-card shadow-xs sm:col-span-1">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Page Volume</span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowVolume((v) => !v)}
                  aria-label={showVolume ? "Hide page volume" : "Show page volume"}
                  title={showVolume ? "Hide amount" : "Show amount"}
                  className="inline-flex size-6 items-center justify-center rounded-md border border-[#D4C3BB]/70 bg-[#FAF2EE] text-[#543825] transition-all duration-150 hover:bg-[#F3DBCE] active:scale-90 cursor-pointer"
                >
                  {showVolume ? (
                    <EyeOff className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                </button>
                <Wallet className="size-3.5 sm:size-4 shrink-0 text-[#543825]" />
              </div>
            </div>
            <p className="font-mono text-[15px] sm:text-xl lg:text-2xl font-bold tabular-nums text-foreground truncate">
              {showVolume ? formatAED(listVolume) : "AED ••••••"}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {items.length} order{items.length === 1 ? "" : "s"} · max 50/page
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs + Search + Urgent Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setTab("unfulfilled");
            }}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer sm:h-9 sm:rounded-full sm:px-4 ${tab === "unfulfilled"
                ? "border-[#543825] bg-[#543825] text-white"
                : "border-[#D4C3BB] bg-card text-foreground hover:bg-[#FAF2EE]"
              }`}
          >
            <Clock className="size-3.5 shrink-0" />
            <span>Unfulfilled ({counts.unfulfilled})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setTab("fulfilled");
            }}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer sm:h-9 sm:rounded-full sm:px-4 ${tab === "fulfilled"
                ? "border-[#15803D] bg-[#15803D] text-white"
                : "border-[#D4C3BB] bg-card text-foreground hover:bg-[#FAF2EE]"
              }`}
          >
            <CheckCircle2 className="size-3.5 shrink-0" />
            <span>Fulfilled · 30D ({counts.fulfilled})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search order #, customer, notes..."
              className="h-10 rounded-xl pl-9"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setUrgentOnly((v) => !v)}
            className={`h-10 shrink-0 rounded-xl px-3 text-xs ${urgentOnly
                ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "border-[#D4C3BB]"
              }`}
          >
            <Flame className="size-3.5" />
            <span className="hidden sm:inline">Urgent Only</span>
          </Button>
        </div>
      </div>

      {/* Table (Desktop) / Cards (Mobile) */}
      <div className={loading ? "opacity-70" : ""}>
        <ResponsiveDataView
          data={displayedItems}
          keyExtractor={(o) => o.id}
          columns={columns}
          emptyState={
            <EmptyState
              icon={Store}
              title={
                tab === "unfulfilled"
                  ? "No Unfulfilled Shopify Orders"
                  : "No Recently Fulfilled Orders"
              }
              description={
                tab === "unfulfilled"
                  ? "Click Sync Shopify Orders to import open, unfulfilled orders from Shopify."
                  : "Orders originally imported as unfulfilled and fulfilled within the last 30 days will appear here."
              }
              action={
                tab === "unfulfilled" ? (
                  <Button
                    type="button"
                    onClick={handleSync}
                    disabled={syncing}
                    className="bg-[#543825] text-white hover:bg-[#6E4F3A]"
                  >
                    <RefreshCw
                      className={`size-4 ${syncing ? "animate-spin" : ""}`}
                    />
                    <span>{syncing ? "Syncing..." : "Sync Shopify Orders"}</span>
                  </Button>
                ) : undefined
              }
            />
          }
          renderMobileCard={(o) => {
            const showUrgent =
              o.status === "UNFULFILLED" && isEffectiveUrgent(o);
            const countdown =
              o.status === "UNFULFILLED" && o.expectedDeliveryDate
                ? getDeliveryCountdown(o.expectedDeliveryDate)
                : null;
            return (
              <Link
                href={`/shopify-orders/${o.id}`}
                className="block w-full max-w-full min-w-0 text-left overflow-hidden"
              >
                <Card className="w-full max-w-full overflow-hidden border-[#D4C3BB] bg-card">
                  <CardContent className="p-3.5 space-y-2 min-w-0">
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-sm font-bold text-foreground">
                            {o.orderNumber}
                          </span>
                          {showUrgent && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                              <Flame className="size-2.5" />
                              {o.customLabel || "Top Urgent"}
                            </span>
                          )}
                          <InternationalOrderBadge
                            country={o.shippingAddress?.country}
                          />
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-foreground truncate">
                          {o.customerName}
                        </p>
                      </div>
                      <div className="shrink-0">
                        <StatusBadge
                          status={
                            o.status === "FULFILLED" ? "delivered" : "pending"
                          }
                          label={
                            o.status === "FULFILLED" ? "FULFILLED" : "UNFULFILLED"
                          }
                        />
                      </div>
                    </div>
                    <p className="w-full truncate text-xs text-muted-foreground">
                      {summarizeItems(o)}
                    </p>
                    <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2 text-xs min-w-0">
                      <span
                        className="truncate text-muted-foreground"
                        title={formatDubaiDateTime(o.orderedAt)}
                        suppressHydrationWarning
                      >
                        {formatShopifyRelativeDateTime(o.orderedAt)}
                        {countdown
                          ? ` · Due ${formatDubaiDate(o.expectedDeliveryDate!)} (${countdown.label})`
                          : ""}
                      </span>
                      <span className="shrink-0 font-mono font-bold text-foreground tabular-nums">
                        {formatAED(o.totalPrice)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          }}
        />
      </div>

      {total > 0 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
    </div>
  );
}
