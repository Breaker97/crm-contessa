"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquareText,
  Phone,
  RefreshCw,
  Scissors,
  Search,
  Store,
  Tag,
} from "lucide-react";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import type { ShopifyOrderDTO } from "@/lib/services/shopify-order.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/crm/empty-state";
import { PageHeader } from "@/components/crm/page-header";
import { TailorOrderDialog } from "@/components/orders/tailor-order-dialog";

interface ShopifyOrdersWorkspaceProps {
  initialItems: ShopifyOrderDTO[];
  initialCounts: { unfulfilled: number; fulfilled: number };
}

function buildTailorNotesFromOrder(order: ShopifyOrderDTO): string {
  const parts: string[] = [];
  if (order.note?.trim()) parts.push(order.note.trim());
  for (const attr of order.noteAttributes) {
    parts.push(`${attr.name}: ${attr.value}`);
  }
  const seenProps = new Set<string>();
  for (const li of order.lineItems) {
    for (const p of li.properties) {
      const line = `${p.name}: ${p.value}`;
      if (!seenProps.has(line)) {
        seenProps.add(line);
        parts.push(line);
      }
    }
  }
  return parts.join("\n");
}

function formatAddress(addr: ShopifyOrderDTO["shippingAddress"]): string | null {
  if (!addr) return null;
  const parts = [
    addr.address1,
    addr.address2,
    addr.city,
    addr.province,
    addr.country,
  ]
    .map((p) => p?.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

export function ShopifyOrdersWorkspace({
  initialItems,
  initialCounts,
}: ShopifyOrdersWorkspaceProps) {
  const { toast } = useToast();
  const [tab, setTab] = React.useState<"unfulfilled" | "fulfilled">(
    "unfulfilled"
  );
  const [items, setItems] = React.useState<ShopifyOrderDTO[]>(initialItems);
  const [counts, setCounts] = React.useState(initialCounts);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [tailorOrder, setTailorOrder] = React.useState<ShopifyOrderDTO | null>(
    null
  );

  const fetchOrders = React.useCallback(
    async (nextTab: "unfulfilled" | "fulfilled", q: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ tab: nextTab });
        if (q.trim()) params.set("search", q.trim());
        const res = await fetch(`/api/shopify-orders?${params.toString()}`);
        const data = await res.json();
        if (res.ok && data.ok) {
          setItems(data.items ?? []);
          if (data.counts) setCounts(data.counts);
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
      fetchOrders(tab, search);
    }, 250);
    return () => clearTimeout(timer);
  }, [tab, search, fetchOrders]);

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
            "Make sure the `read_orders` scope is enabled on your Shopify app.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Shopify Orders Synced",
        description: `${data.fetched ?? 0} unfulfilled fetched · ${data.created ?? 0} new · ${data.movedToFulfilled ?? 0} moved to Fulfilled · ${data.prunedExpired ?? 0} expired removed.`,
      });
      await fetchOrders(tab, search);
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

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <button
            type="button"
            onClick={() => setTab("unfulfilled")}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer sm:h-9 sm:rounded-full sm:px-4 ${
              tab === "unfulfilled"
                ? "border-[#543825] bg-[#543825] text-white"
                : "border-[#D4C3BB] bg-card text-foreground hover:bg-[#FAF2EE]"
            }`}
          >
            <Clock className="size-3.5 shrink-0" />
            <span>Unfulfilled ({counts.unfulfilled})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("fulfilled")}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer sm:h-9 sm:rounded-full sm:px-4 ${
              tab === "fulfilled"
                ? "border-[#15803D] bg-[#15803D] text-white"
                : "border-[#D4C3BB] bg-card text-foreground hover:bg-[#FAF2EE]"
            }`}
          >
            <CheckCircle2 className="size-3.5 shrink-0" />
            <span>Fulfilled · 30D ({counts.fulfilled})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, phone, notes..."
            className="h-10 rounded-xl pl-9"
          />
        </div>
      </div>

      {/* Order Cards */}
      {items.length === 0 ? (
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
      ) : (
        <div className={`space-y-3 ${loading ? "opacity-70" : ""}`}>
          {items.map((order) => {
            const addr = formatAddress(order.shippingAddress);
            const isUrgent = Boolean(
              order.tags?.toLowerCase().includes("urgent")
            );
            return (
              <Card
                key={order.id}
                className="overflow-hidden border-[#D4C3BB] bg-card"
              >
                <CardContent className="p-3.5 sm:p-5 space-y-3">
                  {/* Top Row */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-bold text-foreground">
                          #{order.orderNumber}
                        </span>
                        <Badge
                          variant={
                            order.status === "FULFILLED" ? "success" : "warning"
                          }
                          className="text-[10px]"
                        >
                          {order.status === "FULFILLED"
                            ? "FULFILLED"
                            : "UNFULFILLED"}
                        </Badge>
                        {order.financialStatus && (
                          <Badge variant="outline" className="text-[10px] uppercase">
                            {order.financialStatus}
                          </Badge>
                        )}
                        {isUrgent && (
                          <Badge variant="danger" className="text-[10px]">
                            URGENT
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Ordered {formatDubaiDate(order.orderedAt)}
                        {order.fulfilledAt
                          ? ` · Fulfilled ${formatDubaiDate(order.fulfilledAt)}`
                          : ""}
                        {order.tags ? ` · Tags: ${order.tags}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:justify-end">
                      <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                        {formatAED(order.totalPrice)}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setTailorOrder(order)}
                        className="h-9 rounded-lg border-[#9e7d1e]/40 bg-[#FAF6EB] px-3 text-xs font-semibold text-[#6E5310] hover:bg-[#F3E9CE]"
                      >
                        <Scissors className="size-3.5 shrink-0" />
                        <span>Tailor Order</span>
                      </Button>
                    </div>
                  </div>

                  {/* Customer Info */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-[#FAF2EE]/70 px-3 py-2 text-xs text-foreground">
                    <span className="font-semibold">{order.customerName}</span>
                    {order.customerPhone && (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Phone className="size-3" />
                        {order.customerPhone}
                      </span>
                    )}
                    {addr && (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <MapPin className="size-3 shrink-0" />
                        <span className="truncate max-w-[320px]">{addr}</span>
                      </span>
                    )}
                  </div>

                  {/* Line Items */}
                  <div className="space-y-2">
                    {order.lineItems.map((li) => (
                      <div
                        key={li.id}
                        className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/60 p-2.5"
                      >
                        {li.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={li.imageUrl}
                            alt={li.title}
                            className="h-16 w-12 shrink-0 rounded-lg border border-border object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-[9px] text-muted-foreground">
                            No Img
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs sm:text-sm font-semibold text-foreground line-clamp-2">
                              {li.title}
                            </p>
                            <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                              ×{li.quantity}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {li.size && (
                              <span className="rounded bg-[#F5ECE9] px-2 py-0.5 font-medium text-[#53443A]">
                                Size: {li.size}
                              </span>
                            )}
                            {li.color && (
                              <span className="rounded bg-[#F5ECE9] px-2 py-0.5 font-medium text-[#53443A]">
                                Color: {li.color}
                              </span>
                            )}
                            {li.sku && (
                              <span className="font-mono text-[10px] text-muted-foreground">
                                {li.sku}
                              </span>
                            )}
                          </div>
                          {li.properties.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {li.properties.map((prop, i) => (
                                <span
                                  key={i}
                                  className="inline-flex items-center gap-1 rounded border border-[#9e7d1e]/30 bg-[#FAF6EB] px-2 py-0.5 text-[10px] font-semibold text-[#6E5310]"
                                >
                                  <Tag className="size-2.5" />
                                  {prop.name}: {prop.value}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Notes & Attributes */}
                  {(order.note || order.noteAttributes.length > 0) && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950 space-y-1">
                      <p className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                        <MessageSquareText className="size-3.5" />
                        <span>Customer / Order Notes</span>
                      </p>
                      {order.note && (
                        <p className="whitespace-pre-wrap text-[12px]">
                          {order.note}
                        </p>
                      )}
                      {order.noteAttributes.map((attr, i) => (
                        <p key={i} className="text-[11px]">
                          <strong>{attr.name}:</strong> {attr.value}
                        </p>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {tailorOrder && (
        <TailorOrderDialog
          open={Boolean(tailorOrder)}
          onOpenChange={(open) => {
            if (!open) setTailorOrder(null);
          }}
          orderNumber={tailorOrder.orderNumber}
          orderedAt={tailorOrder.orderedAt}
          isUrgent={Boolean(tailorOrder.tags?.toLowerCase().includes("urgent"))}
          customLabel={tailorOrder.tags}
          tailoringNotes={buildTailorNotesFromOrder(tailorOrder)}
          items={tailorOrder.lineItems.map((li) => ({
            id: li.id,
            imageUrl: li.imageUrl,
            titleSnapshot: li.title,
            sizeSnapshot: li.size,
            colorSnapshot: li.color,
            quantity: li.quantity,
          }))}
        />
      )}
    </div>
  );
}
