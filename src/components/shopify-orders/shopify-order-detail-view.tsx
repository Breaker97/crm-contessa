"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Flame,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  Scissors,
  ShoppingBag,
  Tag,
  User,
  Wallet,
} from "lucide-react";
import {
  formatAED,
  formatDubaiDate,
  getDeliveryCountdown,
} from "@/lib/utils";
import type { ShopifyOrderDTO } from "@/lib/services/shopify-order.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateInput } from "@/components/ui/date-input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/crm/status-badge";
import { TailorOrderDialog } from "@/components/orders/tailor-order-dialog";
import {
  InternationalOrderBadge,
  isInternationalCountry,
} from "@/components/shopify-orders/international-badge";

const LABEL_PRESETS = ["Top Urgent", "VIP", "Bridal", "Alteration", "Gift"];

function formatDubaiTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function isTrackingAttr(name: string): boolean {
  const n = name.trim().toLowerCase();
  return (
    n.startsWith("_") ||
    n.startsWith("utm_") ||
    n.startsWith("utm ") ||
    n.startsWith("fb_") ||
    n.startsWith("fbclid") ||
    n.startsWith("gclid") ||
    n.startsWith("ttclid") ||
    n.startsWith("msclkid") ||
    n === "referrer" ||
    n === "landing_site" ||
    n === "source_name" ||
    n === "campaign" ||
    n === "ad_id" ||
    n === "adset_id" ||
    n === "campaign_id"
  );
}

function isEffectiveUrgent(order: ShopifyOrderDTO): boolean {
  return (
    order.isUrgent ||
    Boolean(order.customLabel?.toLowerCase().includes("urgent")) ||
    Boolean(order.tags?.toLowerCase().includes("urgent"))
  );
}

function buildTailorNotes(order: ShopifyOrderDTO): string {
  const parts: string[] = [];
  if (order.note?.trim()) parts.push(order.note.trim());
  for (const attr of order.noteAttributes) {
    if (!isTrackingAttr(attr.name)) {
      const cleanedKey = attr.name.trim().toLowerCase();
      if (
        cleanedKey === "notes_&_suggestions" ||
        cleanedKey === "notes & suggestions" ||
        cleanedKey === "note" ||
        cleanedKey === "notes"
      ) {
        parts.push(attr.value);
      } else {
        parts.push(`${attr.name}: ${attr.value}`);
      }
    }
  }
  if (order.internalNotes?.trim()) {
    parts.push(order.internalNotes.trim());
  }
  return parts.join("\n");
}

function formatAddressLines(
  addr: ShopifyOrderDTO["shippingAddress"]
): string[] {
  if (!addr) return [];
  const line1 = [addr.address1, addr.address2]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(", ");
  const line2 = [addr.city, addr.province, addr.country]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(", ");
  return [line1, line2].filter(Boolean);
}

export function ShopifyOrderDetailView({
  initialOrder,
}: {
  initialOrder: ShopifyOrderDTO;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [order, setOrder] = React.useState<ShopifyOrderDTO>(initialOrder);
  const [draftUrgent, setDraftUrgent] = React.useState<boolean>(
    isEffectiveUrgent(initialOrder)
  );
  const [draftDueDate, setDraftDueDate] = React.useState<string>(
    initialOrder.expectedDeliveryDate
      ? initialOrder.expectedDeliveryDate.slice(0, 10)
      : ""
  );
  const [draftLabel, setDraftLabel] = React.useState<string>(
    initialOrder.customLabel ?? ""
  );
  const [draftInternalNotes, setDraftInternalNotes] = React.useState<string>(
    initialOrder.internalNotes ?? ""
  );
  const [savingMeta, setSavingMeta] = React.useState(false);
  const [tailorOpen, setTailorOpen] = React.useState(false);
  const [previewImage, setPreviewImage] = React.useState<{
    src: string;
    title: string;
  } | null>(null);

  const urgentActive = isEffectiveUrgent(order);
  const countdown =
    order.status === "UNFULFILLED" && order.expectedDeliveryDate
      ? getDeliveryCountdown(order.expectedDeliveryDate)
      : null;
  const addrLines = formatAddressLines(order.shippingAddress);
  const totalUnits = order.lineItems.reduce((s, li) => s + li.quantity, 0);

  async function handleSaveMeta() {
    setSavingMeta(true);
    try {
      const res = await fetch(`/api/shopify-orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isUrgent: draftUrgent,
          expectedDeliveryDate: draftDueDate || null,
          customLabel: draftLabel.trim() || null,
          internalNotes: draftInternalNotes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.order) {
        toast({
          tone: "error",
          title: "Save Failed",
          description: data.error ?? "Unable to save order priority settings.",
        });
        return;
      }
      setOrder(data.order as ShopifyOrderDTO);
      toast({
        tone: "success",
        title: "Order Updated",
        description: `Priority & notes saved for #${order.orderNumber}.`,
      });
      router.refresh();
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to save order settings.",
      });
    } finally {
      setSavingMeta(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header matching Manual Order Detail */}
      <header className="rounded-2xl border border-[#D4C3BB] bg-card p-4 shadow-xs sm:p-5">
        <Link
          href="/shopify-orders"
          className="group mb-3 inline-flex items-center gap-1.5 rounded-lg border border-[#D4C3BB] bg-[#FAF2EE] px-3 py-1.5 text-xs font-semibold text-[#543825] shadow-2xs transition-all duration-150 hover:border-[#543825]/50 hover:bg-[#F3DBCE] hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.94] active:ring-2 active:ring-[#543825]/20"
        >
          <ArrowLeft className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />
          <span>Back to Shopify Orders</span>
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-[11px] text-muted-foreground">
              Ordered {formatDubaiDate(order.orderedAt)} at{" "}
              {formatDubaiTimeShort(order.orderedAt)} · Shopify ·{" "}
              {order.currency}
              {order.fulfilledAt
                ? ` · Fulfilled ${formatDubaiDate(order.fulfilledAt)}`
                : ""}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                #{order.orderNumber}
              </h1>
              <StatusBadge
                status={order.status === "FULFILLED" ? "delivered" : "pending"}
                label={
                  order.status === "FULFILLED" ? "FULFILLED" : "UNFULFILLED"
                }
              />
              {order.financialStatus && (
                <Badge
                  variant={
                    order.financialStatus.toLowerCase() === "paid"
                      ? "success"
                      : "outline"
                  }
                  className="text-[10px] uppercase"
                >
                  {order.financialStatus}
                </Badge>
              )}
              {urgentActive && order.status === "UNFULFILLED" && (
                <Badge variant="danger" className="gap-1 text-[10px]">
                  <Flame className="size-2.5" />
                  {order.customLabel || "Top Urgent"}
                </Badge>
              )}
              {!urgentActive && order.customLabel && (
                <Badge variant="secondary" className="text-[10px]">
                  {order.customLabel}
                </Badge>
              )}
              <InternationalOrderBadge
                country={order.shippingAddress?.country}
              />
            </div>
            {countdown && (
              <p
                className={`text-xs ${
                  countdown.isUrgentSoon || countdown.daysRemaining <= 2
                    ? "font-semibold text-rose-600"
                    : "text-muted-foreground"
                }`}
              >
                Due {formatDubaiDate(order.expectedDeliveryDate!)} ·{" "}
                {countdown.label}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => setTailorOpen(true)}
              className="h-10 w-full justify-center rounded-xl border border-[#9e7d1e]/40 bg-[#FAF6EB] px-4 text-xs font-semibold text-[#6E5310] shadow-none hover:bg-[#F3E9CE] sm:h-9 sm:w-auto sm:rounded-lg"
            >
              <Scissors className="size-4 sm:size-3.5" />
              <span>Print Tailor Order (A5)</span>
            </Button>
          </div>
        </div>
      </header>

      {/* 2-Column Layout matching Manual Order Detail (8 / 4 split) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left: Items + Notes + Payment Summary */}
        <div className="space-y-5 lg:col-span-8">
          <Card className="overflow-hidden border-[#D4C3BB]">
            <CardHeader className="border-b border-border bg-[#FAF2EE]/60 px-5 py-3.5">
              <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
                <ShoppingBag className="size-4 text-[#543825]" />
                <span>Order Items ({totalUnits})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-5 space-y-3">
              {order.lineItems.map((li) => (
                <div
                  key={li.id}
                  className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/60 p-3"
                >
                  {li.imageUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImage({
                          src: li.imageUrl!,
                          title: li.title,
                        })
                      }
                      className="shrink-0 cursor-zoom-in overflow-hidden rounded-lg border border-border"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={li.imageUrl}
                        alt={li.title}
                        className="h-20 w-16 object-cover object-top transition-transform hover:scale-105"
                      />
                    </button>
                  ) : (
                    <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-[10px] text-muted-foreground">
                      No Img
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                      <p className="text-sm font-semibold leading-snug text-foreground">
                        {li.title}
                      </p>
                      <span className="shrink-0 font-mono text-sm font-bold text-foreground tabular-nums">
                        {formatAED(li.unitPrice * li.quantity)}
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
                      <span className="font-mono text-muted-foreground">
                        {formatAED(li.unitPrice)} × {li.quantity}
                      </span>
                      {li.sku && (
                        <span className="font-mono text-[10px] text-muted-foreground">
                          SKU: {li.sku}
                        </span>
                      )}
                    </div>
                    {li.properties.filter((p) => !isTrackingAttr(p.name))
                      .length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {li.properties
                          .filter((p) => !isTrackingAttr(p.name))
                          .map((prop, i) => (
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
            </CardContent>
          </Card>

          {(order.note || order.noteAttributes.length > 0) && (
            <Card className="border-amber-200 bg-amber-50/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm text-amber-900">
                  <MessageSquareText className="size-4" />
                  <span>Customer / Shopify Order Notes</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-amber-950">
                {order.note && (
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {order.note}
                  </p>
                )}
                {order.noteAttributes.map((attr, i) => (
                  <p key={i}>
                    <strong>{attr.name}:</strong> {attr.value}
                  </p>
                ))}
              </CardContent>
            </Card>
          )}

          <Card className="border-[#D4C3BB]">
            <CardHeader className="border-b border-border bg-[#FAF2EE]/60 px-5 py-3.5">
              <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
                <Wallet className="size-4 text-[#543825]" />
                <span>Payment Summary</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-5 space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal ({totalUnits} items)</span>
                <span className="font-mono text-foreground tabular-nums">
                  {formatAED(order.subtotalPrice)}
                </span>
              </div>
              {order.totalDiscount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Discount</span>
                  <span className="font-mono text-[#15803D] tabular-nums">
                    -{formatAED(order.totalDiscount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Shipping</span>
                <span className="font-mono text-foreground tabular-nums">
                  {order.totalShipping > 0
                    ? formatAED(order.totalShipping)
                    : "Free"}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2.5 text-base font-bold text-foreground">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  {formatAED(order.totalPrice)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Customer & Priority Controls */}
        <div className="space-y-5 lg:col-span-4">
          <Card className="border-[#D4C3BB]">
            <CardHeader className="border-b border-border bg-[#FAF2EE]/60 px-4 py-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <User className="size-4 text-[#543825]" />
                <span>Customer &amp; Shipping</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2 text-xs">
              <p className="text-sm font-semibold text-foreground">
                {order.customerName}
              </p>
              {order.customerPhone && (
                <p className="flex items-center gap-1.5 font-mono text-muted-foreground">
                  <Phone className="size-3.5 shrink-0" />
                  <span>{order.customerPhone}</span>
                </p>
              )}
              {order.customerEmail && (
                <p className="flex items-center gap-1.5 text-muted-foreground truncate">
                  <Mail className="size-3.5 shrink-0" />
                  <span className="truncate">{order.customerEmail}</span>
                </p>
              )}
              {addrLines.length > 0 && (
                <div className="flex items-start gap-1.5 border-t border-border/70 pt-2 text-muted-foreground">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" />
                  <div className="space-y-0.5">
                    {addrLines.map((l, i) => (
                      <p key={i}>{l}</p>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-rose-200/80 bg-rose-50/30">
            <CardHeader className="border-b border-rose-200/60 px-4 py-3">
              <CardTitle className="flex items-center gap-2 text-sm text-rose-800">
                <Flame className="size-4" />
                <span>Priority &amp; Tailor Settings</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-rose-900">
                  Mark as URGENT Order
                </span>
                <input
                  type="checkbox"
                  checked={draftUrgent}
                  onChange={(e) => setDraftUrgent(e.target.checked)}
                  className="size-4 accent-rose-600"
                />
              </label>

              <div className="space-y-1">
                <Label className="text-[11px]">Expected Delivery Date</Label>
                <DateInput value={draftDueDate} onChange={setDraftDueDate} />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px]">Custom Label</Label>
                <Input
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  placeholder="Top Urgent, VIP, Bridal..."
                  className="h-9 bg-white text-xs"
                />
                <div className="flex flex-wrap gap-1">
                  {LABEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setDraftLabel(preset);
                        if (preset.toLowerCase().includes("urgent")) {
                          setDraftUrgent(true);
                        }
                      }}
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                        draftLabel === preset
                          ? "border-[#543825] bg-[#543825] text-white"
                          : "border-[#D4C3BB] bg-white text-[#543825]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">
                  Internal / Tailor Note (Optional)
                </Label>
                <textarea
                  rows={2}
                  value={draftInternalNotes}
                  onChange={(e) => setDraftInternalNotes(e.target.value)}
                  placeholder="Printed on A5 Tailor Sheet..."
                  className="w-full rounded-lg border border-input bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <Button
                type="button"
                size="sm"
                onClick={handleSaveMeta}
                disabled={savingMeta}
                className="h-9 w-full bg-rose-600 text-xs text-white hover:bg-rose-700"
              >
                {savingMeta ? "Saving..." : "Save Priority & Date"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <TailorOrderDialog
        open={tailorOpen}
        onOpenChange={setTailorOpen}
        orderNumber={order.orderNumber}
        orderedAt={order.orderedAt}
        expectedDeliveryDate={order.expectedDeliveryDate}
        isUrgent={urgentActive}
        internationalCountry={
          isInternationalCountry(order.shippingAddress?.country)
            ? order.shippingAddress?.country?.trim() || null
            : null
        }
        customLabel={order.customLabel || order.tags}
        tailoringNotes={buildTailorNotes(order)}
        items={order.lineItems.map((li) => ({
          id: li.id,
          imageUrl: li.imageUrl,
          titleSnapshot: li.title,
          sizeSnapshot: li.size,
          colorSnapshot: li.color,
          quantity: li.quantity,
          properties: li.properties.filter((p) => !isTrackingAttr(p.name)),
        }))}
      />

      <Dialog
        open={Boolean(previewImage)}
        onOpenChange={(open) => {
          if (!open) setPreviewImage(null);
        }}
      >
        <DialogContent className="max-w-md p-3 sm:p-4">
          <DialogHeader className="pr-8">
            <DialogTitle className="truncate text-sm font-semibold">
              {previewImage?.title}
            </DialogTitle>
          </DialogHeader>
          {previewImage && (
            <div className="overflow-hidden rounded-xl border border-border bg-[#FAF2EE]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImage.src}
                alt={previewImage.title}
                className="max-h-[75vh] w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
