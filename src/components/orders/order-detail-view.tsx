"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Link2,
  MapPin,
  MessageSquare,
  Printer,
  Scissors,
  Truck,
  User,
} from "lucide-react";
import { formatAED, formatDubaiDate, getDeliveryCountdown } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { StatusBadge, type StatusTone } from "@/components/crm/status-badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RecordPaymentSheet } from "@/components/payments/record-payment-sheet";
import { CreateDeliverySheet } from "@/components/shipping/create-delivery-sheet";

export interface OrderDetailData {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  source: string;
  currency: string;
  subtotal: number;
  discountAmount: number;
  vatAmount: number;
  shippingFee: number;
  totalAmount: number;
  tailoringNotes: string | null;
  internalNotes: string | null;
  isUrgent: boolean;
  expectedDeliveryDate: string | null;
  customLabel: string | null;
  orderedAt: string;
  customer: {
    id: string;
    customerCode: string | null;
    fullName: string;
    phone: string;
    whatsapp: string | null;
    email: string | null;
  };
  shippingAddress: {
    id: string;
    label: string | null;
    emirate: string;
    city: string | null;
    area: string | null;
    street: string;
    building: string | null;
    country: string;
    instructions: string | null;
  } | null;
  items: {
    id: string;
    titleSnapshot: string;
    skuSnapshot: string | null;
    sizeSnapshot: string | null;
    colorSnapshot: string | null;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
  invoices: {
    id: string;
    invoiceNumber: string;
    subtotal: number;
    vatAmount: number;
    totalAmount: number;
    currency: string;
    issuedAt: string;
  }[];
}

function mapStatus(status: string): StatusTone {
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

export function OrderDetailView({ order }: { order: OrderDetailData }) {
  const router = useRouter();
  const { toast } = useToast();

  const [status, setStatus] = React.useState(order.status);
  const [isUrgent, setIsUrgent] = React.useState(order.isUrgent);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = React.useState(
    order.expectedDeliveryDate ? order.expectedDeliveryDate.slice(0, 10) : ""
  );
  const [customLabel, setCustomLabel] = React.useState(
    order.customLabel ?? ""
  );
  const [savingPriority, setSavingPriority] = React.useState(false);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);
  const [generatingInvoice, setGeneratingInvoice] = React.useState(false);
  const [invoiceOpen, setInvoiceOpen] = React.useState(false);
  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [shipOpen, setShipOpen] = React.useState(false);
  const [generatingPaymob, setGeneratingPaymob] = React.useState(false);
  const [paymobInfo, setPaymobInfo] = React.useState<{
    url: string;
    amountAed: number;
  } | null>(null);

  const activeInvoice = order.invoices[0] ?? null;
  const countdown = getDeliveryCountdown(
    expectedDeliveryDate
      ? `${expectedDeliveryDate}T09:00:00+04:00`
      : order.expectedDeliveryDate
  );

  async function handleSavePriority() {
    setSavingPriority(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isUrgent,
          expectedDeliveryDate: expectedDeliveryDate || null,
          customLabel: customLabel || null,
        }),
      });
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Update Failed",
          description: "Unable to save delivery date & label.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Priority & Label Saved",
        description: isUrgent
          ? "Marked as URGENT with 9:00 AM WhatsApp reminder scheduled."
          : "Order delivery details updated.",
      });
      router.refresh();
    } finally {
      setSavingPriority(false);
    }
  }

  async function handleStatusChange(nextStatus: string) {
    setStatus(nextStatus);
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast({
          tone: "error",
          title: "Status Update Failed",
          description: data.error ?? "Unable to update status.",
        });
        setStatus(order.status);
        return;
      }
      toast({
        tone: "success",
        title: "Order Status Updated",
        description: `${order.orderNumber} is now ${nextStatus}.`,
      });
      router.refresh();
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleGenerateInvoice() {
    setGeneratingInvoice(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/invoice`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Invoice Failed",
          description: data.error ?? "Unable to generate invoice.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Invoice Ready",
        description: `Invoice ${data.invoice.invoiceNumber} generated.`,
      });
      router.refresh();
      setInvoiceOpen(true);
    } finally {
      setGeneratingInvoice(false);
    }
  }

  async function handleGeneratePaymobLink() {
    setGeneratingPaymob(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/paymob`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Paymob Error",
          description: data.error ?? "Unable to generate Paymob link.",
        });
        return;
      }
      setPaymobInfo({ url: data.checkoutUrl, amountAed: data.amountAed });
      toast({
        tone: "success",
        title: "Paymob Link Ready",
        description: `Payment link created for ${formatAED(data.amountAed)}.`,
      });
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to connect to Paymob.",
      });
    } finally {
      setGeneratingPaymob(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Orders</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-foreground">
              {order.orderNumber}
            </h1>
            <StatusBadge status={mapStatus(status)} label={status} />
            {isUrgent && <Badge variant="danger">URGENT</Badge>}
            {customLabel && <Badge variant="gold">{customLabel}</Badge>}
            {countdown && (
              <Badge variant={countdown.isUrgentSoon ? "warning" : "secondary"}>
                {countdown.label}
              </Badge>
            )}
            <Badge variant="secondary">{order.source}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Ordered {formatDubaiDate(order.orderedAt)} · Currency: {order.currency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Update order status"
            value={status}
            disabled={updatingStatus}
            onChange={(e) => handleStatusChange(e.target.value)}
            wrapperClassName="w-44"
          >
            <option value="PENDING">PENDING</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="TAILORING">TAILORING</option>
            <option value="READY_TO_SHIP">READY TO SHIP</option>
            <option value="SHIPPED">SHIPPED</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="CANCELLED">CANCELLED</option>
          </Select>

          {activeInvoice ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setInvoiceOpen(true)}
            >
              <FileText className="size-4" />
              <span>View Invoice</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="gold"
              disabled={generatingInvoice}
              onClick={handleGenerateInvoice}
            >
              <FileText className="size-4" />
              <span>
                {generatingInvoice ? "Generating..." : "Generate Invoice"}
              </span>
            </Button>
          )}
          <Button
            type="button"
            variant="default"
            onClick={() => setPaymentOpen(true)}
          >
            <CreditCard className="size-4" />
            <span>Record Payment</span>
          </Button>
          {order.paymentStatus !== "PAID" && order.status !== "CANCELLED" && (
            <Button
              type="button"
              variant="outline"
              disabled={generatingPaymob}
              onClick={handleGeneratePaymobLink}
            >
              <Link2 className="size-4 text-brand-gold-deep" />
              <span>
                {generatingPaymob ? "Creating Link..." : "Paymob Link"}
              </span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => setShipOpen(true)}
          >
            <Truck className="size-4" />
            <span>Dispatch</span>
          </Button>
          <Button asChild type="button" variant="outline">
            <a
              href={`https://wa.me/${(
                order.customer.whatsapp || order.customer.phone
              ).replace(/\D/g, "")}?text=${encodeURIComponent(
                `Hello ${order.customer.fullName.split(" ")[0]}, update on your Contessa Collection order ${order.orderNumber} (${formatAED(order.totalAmount)}): current status is ${status}.`
              )}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageSquare className="size-4 text-emerald-700" />
              <span>WhatsApp</span>
            </a>
          </Button>
        </div>
      </div>

      {/* Paymob Checkout Link Banner */}
      {paymobInfo && (
        <Card className="border-brand-gold/50 bg-accent/35">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-foreground">
                Paymob Checkout Link Ready ({formatAED(paymobInfo.amountAed)})
              </p>
              <p className="truncate font-mono text-xs text-muted-foreground">
                {paymobInfo.url}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(paymobInfo.url);
                  toast({
                    tone: "success",
                    title: "Copied",
                    description: "Paymob link copied to clipboard.",
                  });
                }}
              >
                <Copy className="size-3.5" />
                <span>Copy Link</span>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={paymobInfo.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-3.5" />
                  <span>Open</span>
                </a>
              </Button>
              <Button asChild size="sm" variant="default">
                <a
                  href={`https://wa.me/${(
                    order.customer.whatsapp || order.customer.phone
                  ).replace(/\D/g, "")}?text=${encodeURIComponent(
                    `Hello ${order.customer.fullName.split(" ")[0]}, please complete payment of ${formatAED(paymobInfo.amountAed)} for your Contessa Collection order ${order.orderNumber} using this secure link:\n${paymobInfo.url}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageSquare className="size-3.5" />
                  <span>Send WhatsApp</span>
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Priority, Delivery Date & Custom Label */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Priority, Delivery Date &amp; Custom Label
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-4 sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="od-deliv">Expected Delivery Date</Label>
            <DateInput
              id="od-deliv"
              value={expectedDeliveryDate}
              onChange={setExpectedDeliveryDate}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="od-label">Custom Label</Label>
            <Input
              id="od-label"
              placeholder="Bridal, VIP, Alteration..."
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium pb-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isUrgent}
              onChange={(e) => setIsUrgent(e.target.checked)}
              className="size-4 accent-rose-600"
            />
            <span className="text-rose-700">Urgent Order</span>
          </label>
          <Button
            type="button"
            variant="outline"
            disabled={savingPriority}
            onClick={handleSavePriority}
          >
            {savingPriority ? "Saving..." : "Save Priority"}
          </Button>
        </CardContent>
      </Card>

      {/* Customer & Delivery */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="size-4 text-brand-gold-deep" />
              Customer
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <Link
              href={`/customers/${order.customer.id}`}
              className="font-semibold text-foreground hover:text-brand-gold-deep"
            >
              {order.customer.fullName}
            </Link>
            <p className="font-mono text-xs text-muted-foreground">
              {order.customer.phone}
            </p>
            {order.customer.email && (
              <p className="text-xs text-muted-foreground">
                {order.customer.email}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="size-4 text-brand-gold-deep" />
              Delivery Address
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {order.shippingAddress ? (
              <>
                <p className="font-medium text-foreground">
                  {order.shippingAddress.emirate},{" "}
                  {order.shippingAddress.country}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[
                    order.shippingAddress.building,
                    order.shippingAddress.street,
                    order.shippingAddress.area,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {order.shippingAddress.instructions && (
                  <p className="text-xs text-muted-foreground">
                    Note: {order.shippingAddress.instructions}
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                No shipping address attached.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Items & Financials */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Order Items ({order.items.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="divide-y divide-border">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 py-3 first:pt-0"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {item.titleSnapshot}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Qty: {item.quantity}
                    {item.sizeSnapshot ? ` · Size: ${item.sizeSnapshot}` : ""}
                    {item.colorSnapshot
                      ? ` · Colour: ${item.colorSnapshot}`
                      : ""}
                    {item.skuSnapshot ? ` · SKU: ${item.skuSnapshot}` : ""}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-foreground">
                  {formatAED(item.totalPrice)}
                </span>
              </div>
            ))}
          </div>

          {order.tailoringNotes && (
            <div className="rounded-xl bg-accent/50 border border-brand-gold/25 p-3.5 text-xs space-y-1">
              <p className="flex items-center gap-1.5 font-semibold text-brand-gold-deep">
                <Scissors className="size-3.5" />
                Tailoring Notes
              </p>
              <p className="text-foreground whitespace-pre-wrap">
                {order.tailoringNotes}
              </p>
            </div>
          )}

          <div className="border-t border-border pt-4 space-y-1.5 text-sm max-w-xs ml-auto">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-mono">{formatAED(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Discount</span>
                <span className="font-mono">
                  -{formatAED(order.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-muted-foreground">
              <span>UAE VAT (5%)</span>
              <span className="font-mono">{formatAED(order.vatAmount)}</span>
            </div>
            {order.shippingFee > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Shipping</span>
                <span className="font-mono">{formatAED(order.shippingFee)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-2 font-semibold text-foreground">
              <span>Total</span>
              <span className="font-mono text-base">
                {formatAED(order.totalAmount)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Printable UAE Tax Invoice Dialog */}
      {activeInvoice && (
        <Dialog open={invoiceOpen} onOpenChange={setInvoiceOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between pr-8">
                <span>Tax Invoice · {activeInvoice.invoiceNumber}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                >
                  <Printer className="size-4" />
                  <span>Print / PDF</span>
                </Button>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 rounded-xl border border-border bg-white p-5 text-sm text-foreground">
              <div className="flex items-start justify-between border-b border-border pb-4">
                <div>
                  <p className="font-serif text-lg font-semibold tracking-wide">
                    CONTESSA COLLECTION LLC
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Dubai, United Arab Emirates
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-mono font-semibold">
                    {activeInvoice.invoiceNumber}
                  </p>
                  <p className="text-muted-foreground">
                    Order: {order.orderNumber}
                  </p>
                  <p className="text-muted-foreground">
                    Issued: {formatDubaiDate(activeInvoice.issuedAt)}
                  </p>
                </div>
              </div>

              <div className="text-xs">
                <p className="text-muted-foreground">Billed To</p>
                <p className="font-semibold text-sm">
                  {order.customer.fullName}
                </p>
                <p className="font-mono">{order.customer.phone}</p>
              </div>

              <div className="divide-y divide-border border-y border-border">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between py-2 text-xs"
                  >
                    <span>
                      {item.titleSnapshot} × {item.quantity}
                    </span>
                    <span className="font-mono font-medium">
                      {formatAED(item.totalPrice)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-mono">
                    {formatAED(activeInvoice.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>UAE VAT (5%)</span>
                  <span className="font-mono">
                    {formatAED(activeInvoice.vatAmount)}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 text-sm font-semibold">
                  <span>Total ({activeInvoice.currency})</span>
                  <span className="font-mono">
                    {formatAED(activeInvoice.totalAmount)}
                  </span>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <RecordPaymentSheet
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        preselectedOrderId={order.id}
        preselectedAmount={order.totalAmount}
        onSuccess={() => router.refresh()}
      />

      <CreateDeliverySheet
        open={shipOpen}
        onOpenChange={setShipOpen}
        preselectedOrderId={order.id}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
