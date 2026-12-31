"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CircleDot,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Edit3,
  ExternalLink,
  FileText,
  Flame,
  Gift,
  Link2,
  MapPin,
  PackageCheck,
  Paperclip,
  Plus,
  Printer,
  RotateCcw,
  Scissors,
  Search,
  Send,
  Shirt,
  Sparkles,
  Tag,
  Trash2,
  User,
  X,
} from "lucide-react";

const CUSTOM_LABEL_PRESETS = [
  { value: "VIP", label: "VIP", icon: Crown },
  { value: "Top Urgent", label: "Top Urgent", icon: Flame },
  { value: "Bridal", label: "Bridal", icon: Sparkles },
  { value: "Alteration", label: "Alteration", icon: Scissors },
  { value: "Gift", label: "Gift", icon: Gift },
] as const;
import { formatAED, formatDubaiDate, getDeliveryCountdown } from "@/lib/utils";
import {
  buildContessaInvoiceHtml,
  openPrintableContessaInvoice,
} from "@/lib/export-invoice";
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
import { CreateReturnExchangeSheet } from "@/components/returns/create-return-exchange-sheet";
import { TailorOrderDialog } from "@/components/orders/tailor-order-dialog";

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
  paidAmount: number;
  pendingAmount: number;
  tailoringNotes: string | null;
  internalNotes: string | null;
  isUrgent: boolean;
  expectedDeliveryDate: string | null;
  customLabel: string | null;
  orderedAt: string;
  updatedAt?: string;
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
    productId?: string | null;
    variantId?: string | null;
    imageUrl?: string | null;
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
  deliveries?: {
    id: string;
    courierName: string;
    trackingNumber: string | null;
    status: string;
    dispatchedAt: string | null;
    createdAt: string;
  }[];
  timeline?: {
    id: string;
    logId?: string;
    rawNote?: string;
    editable?: boolean;
    title: string;
    detail?: string;
    link?: string;
    attachmentUrl?: string;
    attachmentName?: string;
    attachmentMime?: string;
    tone: "default" | "success" | "warning" | "gold";
    at: string;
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

interface CatalogProductOption {
  id: string;
  title: string;
  sku: string | null;
  basePrice: number;
  imageUrl: string | null;
  variants: {
    id: string;
    title: string;
    sku: string | null;
    size: string | null;
    color: string | null;
    price: number;
  }[];
}

interface EditableOrderItem {
  productId: string | null;
  variantId: string | null;
  imageUrl: string | null;
  titleSnapshot: string;
  skuSnapshot: string | null;
  sizeSnapshot: string;
  colorSnapshot: string;
  quantity: number;
  unitPrice: number;
}

export function OrderDetailView({ order }: { order: OrderDetailData }) {
  const router = useRouter();
  const { toast } = useToast();

  const status = order.status;
  const [isUrgent, setIsUrgent] = React.useState(order.isUrgent);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = React.useState(
    order.expectedDeliveryDate ? order.expectedDeliveryDate.slice(0, 10) : ""
  );
  const [customLabel, setCustomLabel] = React.useState(
    order.customLabel ?? ""
  );
  const [savingPriority, setSavingPriority] = React.useState(false);
  const [editingPriority, setEditingPriority] = React.useState(false);
  const [editingItems, setEditingItems] = React.useState(false);
  const [savingItems, setSavingItems] = React.useState(false);
  const [catalogProducts, setCatalogProducts] = React.useState<
    CatalogProductOption[]
  >([]);
  const [productSearch, setProductSearch] = React.useState("");
  const [draftItems, setDraftItems] = React.useState<EditableOrderItem[]>(() =>
    order.items.map((it) => ({
      productId: it.productId ?? null,
      variantId: it.variantId ?? null,
      imageUrl: it.imageUrl ?? null,
      titleSnapshot: it.titleSnapshot,
      skuSnapshot: it.skuSnapshot,
      sizeSnapshot: it.sizeSnapshot ?? "",
      colorSnapshot: it.colorSnapshot ?? "",
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    }))
  );
  const [draftDiscount, setDraftDiscount] = React.useState(
    String(order.discountAmount)
  );
  const [draftShipping, setDraftShipping] = React.useState(
    String(order.shippingFee)
  );
  const [generatingInvoice, setGeneratingInvoice] = React.useState(false);
  const [invoiceOpen, setInvoiceOpen] = React.useState(false);
  const [tailorOpen, setTailorOpen] = React.useState(false);
  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [shipOpen, setShipOpen] = React.useState(false);
  const [markingDelivered, setMarkingDelivered] = React.useState(false);
  const [returnOpen, setReturnOpen] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelReasonPreset, setCancelReasonPreset] = React.useState(
    "Customer requested"
  );
  const [cancelReason, setCancelReason] = React.useState("");
  const [cancelling, setCancelling] = React.useState(false);
  const [previewImage, setPreviewImage] = React.useState<{
    src: string;
    title: string;
  } | null>(null);
  const [paymobDialogOpen, setPaymobDialogOpen] = React.useState(false);
  const [paymobCustomAmount, setPaymobCustomAmount] = React.useState(
    String(order.pendingAmount > 0 ? order.pendingAmount : order.totalAmount)
  );
  const [generatingPaymob, setGeneratingPaymob] = React.useState(false);
  const [timelineNote, setTimelineNote] = React.useState("");
  const [timelineFile, setTimelineFile] = React.useState<File | null>(null);
  const [postingTimeline, setPostingTimeline] = React.useState(false);
  const [timelineItems, setTimelineItems] = React.useState(
    order.timeline ?? []
  );
  const [editingLogId, setEditingLogId] = React.useState<string | null>(null);
  const [editingLogText, setEditingLogText] = React.useState("");
  const [savingLogEdit, setSavingLogEdit] = React.useState(false);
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
        title: "Order Details Saved",
        description: isUrgent
          ? "Marked as URGENT with 9:00 AM WhatsApp reminder scheduled."
          : "Order delivery details updated.",
      });
      setEditingPriority(false);
      router.refresh();
    } finally {
      setSavingPriority(false);
    }
  }

  async function handleStartEditItems() {
    setDraftItems(
      order.items.map((it) => ({
        productId: it.productId ?? null,
        variantId: it.variantId ?? null,
        imageUrl: it.imageUrl ?? null,
        titleSnapshot: it.titleSnapshot,
        skuSnapshot: it.skuSnapshot,
        sizeSnapshot: it.sizeSnapshot ?? "",
        colorSnapshot: it.colorSnapshot ?? "",
        quantity: it.quantity,
        unitPrice: it.unitPrice,
      }))
    );
    setDraftDiscount(String(order.discountAmount));
    setDraftShipping(String(order.shippingFee));
    setProductSearch("");
    setEditingItems(true);

    if (catalogProducts.length === 0) {
      try {
        const res = await fetch("/api/orders/options");
        const data = await res.json();
        if (res.ok && data.products) {
          setCatalogProducts(data.products);
        }
      } catch {
        // Non-blocking: admin can still add custom items
      }
    }
  }

  function handleAddCatalogProduct(prod: CatalogProductOption) {
    const firstVar = prod.variants[0];
    setDraftItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        variantId: firstVar?.id ?? null,
        imageUrl: prod.imageUrl,
        titleSnapshot: prod.title,
        skuSnapshot: firstVar?.sku ?? prod.sku ?? null,
        sizeSnapshot: firstVar?.size ?? "",
        colorSnapshot: firstVar?.color ?? "",
        quantity: 1,
        unitPrice: firstVar?.price ?? prod.basePrice,
      },
    ]);
    setProductSearch("");
  }

  async function handleSaveOrderItems() {
    if (draftItems.length === 0) {
      toast({
        tone: "error",
        title: "At least one item required",
        description: "Add at least one product before saving.",
      });
      return;
    }

    setSavingItems(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discountAmount: Math.max(0, Number(draftDiscount || 0)),
          shippingFee: Math.max(0, Number(draftShipping || 0)),
          items: draftItems.map((it) => ({
            productId: it.productId,
            variantId: it.variantId,
            titleSnapshot: it.titleSnapshot,
            skuSnapshot: it.skuSnapshot,
            sizeSnapshot: it.sizeSnapshot || null,
            colorSnapshot: it.colorSnapshot || null,
            quantity: Math.max(1, it.quantity),
            unitPrice: Math.max(0, it.unitPrice),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Update Failed",
          description: data.error ?? "Unable to update order items.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Order Updated",
        description: "Items and order total have been recalculated.",
      });
      setEditingItems(false);
      router.refresh();
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to save order changes.",
      });
    } finally {
      setSavingItems(false);
    }
  }

  const editSubtotal = Number(
    draftItems
      .reduce((sum, it) => sum + it.quantity * it.unitPrice, 0)
      .toFixed(2)
  );
  const editDiscount = Math.min(
    editSubtotal,
    Math.max(0, Number(draftDiscount || 0))
  );
  const editTaxable = Math.max(0, editSubtotal - editDiscount);
  const editVat = Number(((editTaxable * 5) / 105).toFixed(2));
  const editShipping = Math.max(0, Number(draftShipping || 0));
  const editTotal = Number((editTaxable + editShipping).toFixed(2));
  const editPending = Math.max(
    0,
    Number((editTotal - order.paidAmount).toFixed(2))
  );

  async function handleMarkDelivered() {
    setMarkingDelivered(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "DELIVERED" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Update Failed",
          description: data.error ?? "Unable to mark order as delivered.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Order Delivered",
        description: `${order.orderNumber} has been marked as Delivered.`,
      });
      router.refresh();
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to update delivery status.",
      });
    } finally {
      setMarkingDelivered(false);
    }
  }

  async function handleCancelOrder() {
    const finalReason =
      cancelReasonPreset === "Custom reason"
        ? cancelReason.trim() || "Cancelled by admin"
        : cancelReason.trim()
          ? `${cancelReasonPreset} — ${cancelReason.trim()}`
          : cancelReasonPreset;
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "CANCELLED",
          cancellationReason: finalReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Cancel Failed",
          description: data.error ?? "Unable to cancel order.",
        });
        return;
      }
      setCancelOpen(false);
      setCancelReasonPreset("Customer requested");
      setCancelReason("");
      toast({
        tone: "success",
        title: "Order Cancelled",
        description: `Order ${order.orderNumber} cancelled. Customer notification queued.`,
      });
      router.refresh();
    } finally {
      setCancelling(false);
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

  async function handlePostTimeline(e: React.FormEvent) {
    e.preventDefault();
    if (!timelineNote.trim() && !timelineFile) return;

    setPostingTimeline(true);
    try {
      let r2Key: string | null = null;
      let fileName: string | null = null;
      let mimeType: string | null = null;

      if (timelineFile) {
        const presignRes = await fetch(
          `/api/orders/${order.id}/timeline/presign`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fileName: timelineFile.name,
              mimeType: timelineFile.type || "application/octet-stream",
              fileSize: timelineFile.size,
            }),
          }
        );
        const presignData = (await presignRes.json()) as {
          uploadUrl?: string;
          r2Key?: string;
          error?: string;
        };
        if (!presignRes.ok || !presignData.uploadUrl || !presignData.r2Key) {
          toast({
            tone: "error",
            title: "Attachment Upload Failed",
            description: presignData.error ?? "Unable to upload file.",
          });
          return;
        }

        const putRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": timelineFile.type || "application/octet-stream",
          },
          body: timelineFile,
        });
        if (!putRes.ok) {
          toast({
            tone: "error",
            title: "Upload Error",
            description: `Storage upload failed (HTTP ${putRes.status}).`,
          });
          return;
        }
        r2Key = presignData.r2Key;
        fileName = timelineFile.name;
        mimeType = timelineFile.type || "application/octet-stream";
      }

      const res = await fetch(`/api/orders/${order.id}/timeline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note: timelineNote.trim(),
          r2Key,
          fileName,
          mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Timeline Post Failed",
          description: data.error ?? "Unable to add timeline entry.",
        });
        return;
      }

      setTimelineNote("");
      setTimelineFile(null);
      if (data.entry) {
        setTimelineItems((prev) => [data.entry, ...prev]);
      }
      toast({
        tone: "success",
        title: "Added to Timeline",
        description: "Note and attachment saved to order history.",
      });
      router.refresh();
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to post timeline entry.",
      });
    } finally {
      setPostingTimeline(false);
    }
  }

  async function handleSaveTimelineEdit(logId: string) {
    if (!editingLogText.trim()) return;
    setSavingLogEdit(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/timeline/${logId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: editingLogText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Edit Failed",
          description: data.error ?? "Unable to edit timeline note.",
        });
        return;
      }
      setTimelineItems((prev) =>
        prev.map((item) =>
          item.logId === logId
            ? {
                ...item,
                title: data.title,
                rawNote: data.rawNote,
                detail: data.detail ?? item.detail,
              }
            : item
        )
      );
      setEditingLogId(null);
      setEditingLogText("");
      toast({
        tone: "success",
        title: "Updated",
        description: "Timeline comment updated.",
      });
      router.refresh();
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to update timeline comment.",
      });
    } finally {
      setSavingLogEdit(false);
    }
  }

  async function handleDeleteTimelineItem(logId: string) {
    try {
      const res = await fetch(`/api/orders/${order.id}/timeline/${logId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Delete Failed",
          description: data.error ?? "Unable to delete timeline item.",
        });
        return;
      }
      setTimelineItems((prev) => prev.filter((item) => item.logId !== logId));
      toast({
        tone: "success",
        title: "Deleted",
        description: "Timeline item removed.",
      });
      router.refresh();
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to delete timeline item.",
      });
    }
  }

  async function handleGeneratePaymobLink(amountAed?: number) {
    setGeneratingPaymob(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/paymob`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          amountAed !== undefined ? { amountAed } : {}
        ),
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
      setPaymobDialogOpen(false);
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

  const latestDelivery = order.deliveries?.[0] ?? null;
  const isFulfilled =
    order.status === "SHIPPED" ||
    order.status === "DELIVERED" ||
    Boolean(latestDelivery);
  const isDelivered = order.status === "DELIVERED";
  const fulfilledAt =
    latestDelivery?.dispatchedAt ??
    latestDelivery?.createdAt ??
    order.updatedAt ??
    order.orderedAt;
  const fulfilledTime = new Date(fulfilledAt).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return (
    <div className="space-y-6">
      {/* Shopify-style Atelier Order Header */}
      <header className="rounded-xl border border-[#D4C3BB] bg-card p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/orders"
            className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D4C3BB] bg-[#FAF2EE] px-3 py-1.5 text-xs font-semibold text-[#543825] shadow-2xs transition-all duration-150 hover:border-[#543825]/50 hover:bg-[#F3DBCE] hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.94] active:ring-2 active:ring-[#543825]/20"
          >
            <ArrowLeft className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />
            <span>Back to Manual Orders</span>
          </Link>
          <p className="text-xs text-muted-foreground">
            Ordered {formatDubaiDate(order.orderedAt)} at{" "}
            {new Date(order.orderedAt).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
              timeZone: "Asia/Dubai",
            })}{" "}
            · Currency: {order.currency}
          </p>
        </div>

        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <h1 className="font-mono text-xl sm:text-[22px] font-semibold tracking-tight text-foreground tabular-nums">
                {order.orderNumber}
              </h1>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {order.paymentStatus === "PAID" ? (
                  <Badge
                    variant="success"
                    className="gap-1 whitespace-nowrap shrink-0 px-2 py-0.5 text-[10px] sm:text-xs"
                  >
                    <CheckCircle2 className="size-3" />
                    <span>Paid</span>
                  </Badge>
                ) : order.paymentStatus === "PARTIALLY_PAID" ? (
                  <Badge
                    variant="warning"
                    className="gap-1 whitespace-nowrap shrink-0 px-2 py-0.5 text-[10px] sm:text-xs"
                  >
                    <CircleDot className="size-3" />
                    <span>Partial Paid</span>
                  </Badge>
                ) : status === "DRAFT" ? (
                  <Badge
                    variant="warning"
                    className="gap-1 whitespace-nowrap shrink-0 px-2 py-0.5 text-[10px] sm:text-xs"
                  >
                    <Clock className="size-3" />
                    <span>Pending</span>
                  </Badge>
                ) : (
                  <Badge
                    variant="warning"
                    className="gap-1 whitespace-nowrap shrink-0 px-2 py-0.5 text-[10px] sm:text-xs"
                  >
                    <Banknote className="size-3" />
                    <span>Unpaid · COD</span>
                  </Badge>
                )}

                <span className="shrink-0">
                  <StatusBadge status={mapStatus(status)} label={status} />
                </span>

                {isUrgent &&
                  !isFulfilled &&
                  !isDelivered &&
                  status !== "CANCELLED" && (
                    <Badge
                      variant="danger"
                      className="gap-1 whitespace-nowrap shrink-0 px-2 py-0.5 text-[10px] sm:text-xs"
                    >
                      <Flame className="size-3" />
                      <span>URGENT</span>
                    </Badge>
                  )}
                {customLabel &&
                  !(
                    (isFulfilled || isDelivered || status === "CANCELLED") &&
                    customLabel.trim().toLowerCase() === "top urgent"
                  ) && (
                    <Badge
                      variant="gold"
                      className="gap-1 whitespace-nowrap shrink-0 px-2 py-0.5 text-[10px] sm:text-xs"
                    >
                      <Crown className="size-3" />
                      <span>{customLabel}</span>
                    </Badge>
                  )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{order.source}</span>
              {countdown && !isFulfilled && !isDelivered && status !== "CANCELLED" && (
                <>
                  <span>·</span>
                  <span
                    className={
                      countdown.isUrgentSoon
                        ? "inline-flex items-center gap-1 font-medium text-[#991B1B]"
                        : "inline-flex items-center gap-1"
                    }
                  >
                    <Clock className="size-3.5" />
                    <span>{countdown.label}</span>
                  </span>
                </>
              )}
              {isFulfilled && latestDelivery && (
                <>
                  <span>·</span>
                  <span className="font-medium text-foreground/80">
                    {latestDelivery.courierName}
                    {latestDelivery.trackingNumber
                      ? ` · #${latestDelivery.trackingNumber}`
                      : ""}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Admin Action Toolbar — equal-width stacked tiles on mobile, inline row on desktop */}
          <div className="grid auto-cols-fr grid-flow-col gap-2 pt-0.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:pt-0">
            {activeInvoice ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-14 flex-col justify-center gap-1 rounded-xl border-[#D4C3BB] bg-[#FAF2EE] px-2 text-[11px] font-semibold text-[#543825] shadow-none hover:bg-[#F3DBCE] sm:h-9 sm:flex-row sm:gap-1.5 sm:rounded-lg sm:px-3 sm:text-xs"
                onClick={() => setInvoiceOpen(true)}
              >
                <FileText className="size-4 sm:size-3.5" />
                <span>Invoice</span>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-14 flex-col justify-center gap-1 rounded-xl border-[#D4C3BB] bg-[#FAF2EE] px-2 text-[11px] font-semibold text-[#543825] shadow-none hover:bg-[#F3DBCE] sm:h-9 sm:flex-row sm:gap-1.5 sm:rounded-lg sm:px-3 sm:text-xs"
                disabled={generatingInvoice}
                onClick={handleGenerateInvoice}
              >
                <FileText className="size-4 sm:size-3.5" />
                <span>{generatingInvoice ? "Saving..." : "Invoice"}</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-14 flex-col justify-center gap-1 rounded-xl border-[#9e7d1e]/40 bg-[#FAF6EB] px-2 text-[11px] font-semibold text-[#6E5310] shadow-none hover:bg-[#F3E9CE] sm:h-9 sm:flex-row sm:gap-1.5 sm:rounded-lg sm:px-3 sm:text-xs"
              onClick={() => setTailorOpen(true)}
            >
              <Scissors className="size-4 sm:size-3.5" />
              <span className="sm:hidden">Tailor</span>
              <span className="hidden sm:inline">Print Tailor Order</span>
            </Button>
            {order.status !== "CANCELLED" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-14 flex-col justify-center gap-1 rounded-xl border-amber-300 bg-amber-50 px-2 text-[11px] font-semibold text-amber-800 shadow-none hover:bg-amber-100 sm:h-9 sm:flex-row sm:gap-1.5 sm:rounded-lg sm:px-3 sm:text-xs"
                onClick={() => setReturnOpen(true)}
              >
                <RotateCcw className="size-4 sm:size-3.5" />
                <span>Return</span>
              </Button>
            )}
            {status !== "CANCELLED" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-14 flex-col justify-center gap-1 rounded-xl border-rose-300 bg-rose-50 px-2 text-[11px] font-semibold text-rose-700 shadow-none hover:bg-rose-100 sm:h-9 sm:flex-row sm:gap-1.5 sm:rounded-lg sm:px-3 sm:text-xs"
                onClick={() => setCancelOpen(true)}
              >
                <X className="size-4 sm:size-3.5" />
                <span className="sm:hidden">Cancel</span>
                <span className="hidden sm:inline">Cancel Order</span>
              </Button>
            )}
            {order.paymentStatus !== "PAID" && order.pendingAmount > 0 && (
              <Button
                type="button"
                size="sm"
                className="h-14 flex-col justify-center gap-1 rounded-xl bg-[#543825] px-2 text-[11px] font-semibold text-white shadow-none hover:bg-[#6E4F3A] sm:h-9 sm:flex-row sm:gap-1.5 sm:rounded-lg sm:px-3 sm:text-xs"
                onClick={() => setPaymentOpen(true)}
              >
                <CreditCard className="size-4 sm:size-3.5" />
                <span className="sm:hidden">Pay</span>
                <span className="hidden sm:inline">Collect Payment</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Shopify-style 2-Column Order Detail Layout (8 / 4 split) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left Column: Fulfillment & Items + Payment + Timeline */}
        <div className="space-y-5 lg:col-span-8">
          <Card className="overflow-hidden border-[#D4C3BB]">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 border-b border-border bg-[#FAF2EE]/60 px-5 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                    isDelivered
                      ? "bg-[#DCFCE7] text-[#166534]"
                      : isFulfilled
                        ? "bg-[#D8F6FE] text-[#18343B]"
                        : "bg-[#F3DBCE] text-[#53443A]"
                  }`}
                >
                  {isDelivered ? (
                    <CheckCircle2 className="size-4.5" />
                  ) : (
                    <PackageCheck className="size-4.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">
                      {isDelivered
                        ? `Delivered (${editingItems ? draftItems.length : order.items.length})`
                        : isFulfilled
                          ? `Fulfilled & Shipped (${editingItems ? draftItems.length : order.items.length})`
                          : `Order Items (${editingItems ? draftItems.length : order.items.length})`}
                    </CardTitle>
                    {isFulfilled && (
                      <Badge
                        variant={isDelivered ? "success" : "secondary"}
                        className="text-[11px]"
                      >
                        {isDelivered ? "Delivered" : "Shipped"}
                      </Badge>
                    )}
                  </div>
                  {isFulfilled && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {latestDelivery?.courierName ?? "Courier"}
                      {latestDelivery?.trackingNumber
                        ? ` · Tracking #${latestDelivery.trackingNumber}`
                        : ""}
                      {" · "}
                      {formatDubaiDate(fulfilledAt)}, {fulfilledTime}
                    </p>
                  )}
                </div>
              </div>
            {order.status !== "CANCELLED" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 px-3 text-xs shrink-0"
                  onClick={() => {
                    if (editingItems) {
                      setEditingItems(false);
                    } else {
                      handleStartEditItems();
                    }
                  }}
                >
                  <Edit3 className="size-3.5" />
                  <span>{editingItems ? "Cancel Edit" : "Edit Order"}</span>
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {!editingItems ? (
                <>
                  <div className="divide-y divide-border">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {item.imageUrl ? (
                            <div className="relative group/img shrink-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.imageUrl}
                                alt={item.titleSnapshot}
                                onClick={() =>
                                  setPreviewImage({
                                    src: item.imageUrl!,
                                    title: item.titleSnapshot,
                                  })
                                }
                                className="h-20 w-16 sm:h-16 sm:w-14 rounded-lg object-cover border border-border cursor-zoom-in transition-transform duration-150 group-hover/img:scale-105"
                              />
                              <div className="pointer-events-none absolute left-0 top-full z-50 mt-2 hidden w-64 rounded-2xl border border-border bg-card p-2 shadow-2xl opacity-0 scale-95 transition-all duration-150 md:block group-hover/img:opacity-100 group-hover/img:scale-100">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={item.imageUrl}
                                  alt={item.titleSnapshot}
                                  className="h-60 w-full rounded-xl object-cover"
                                />
                                <p className="mt-1.5 truncate px-1 text-xs font-medium text-foreground">
                                  {item.titleSnapshot}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="flex size-14 items-center justify-center rounded-lg bg-secondary text-muted-foreground border border-border shrink-0">
                              <Shirt className="size-5" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <p className="text-sm font-semibold leading-snug text-foreground line-clamp-2 sm:truncate">
                              {item.titleSnapshot}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              {item.sizeSnapshot && (
                                <span className="rounded bg-[#F5ECE9] px-1.5 py-0.5 text-[11px] font-medium text-[#50453E]">
                                  Size: {item.sizeSnapshot}
                                </span>
                              )}
                              {item.colorSnapshot && (
                                <span className="rounded bg-[#F5ECE9] px-1.5 py-0.5 text-[11px] font-medium text-[#50453E]">
                                  Colour: {item.colorSnapshot}
                                </span>
                              )}
                              <span className="font-mono text-[11px] tabular-nums">
                                {formatAED(item.unitPrice)} × {item.quantity}
                              </span>
                            </div>
                            <p className="font-mono text-sm font-semibold text-foreground tabular-nums sm:hidden">
                              {formatAED(item.totalPrice)}
                            </p>
                          </div>
                        </div>
                        <span className="hidden font-mono text-sm font-semibold text-foreground tabular-nums shrink-0 sm:inline">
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

                </>
              ) : (
                <div className="space-y-4">
                  {/* Search & Add Product */}
                  <div className="space-y-2 rounded-xl border border-border bg-secondary/30 p-3">
                    <Label className="text-xs font-semibold">
                      Add Product to Order
                    </Label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Search model # or product name..."
                          className="pl-9"
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setDraftItems((prev) => [
                            ...prev,
                            {
                              productId: null,
                              variantId: null,
                              imageUrl: null,
                              titleSnapshot: "Custom Item",
                              skuSnapshot: null,
                              sizeSnapshot: "",
                              colorSnapshot: "",
                              quantity: 1,
                              unitPrice: 0,
                            },
                          ])
                        }
                      >
                        <Plus className="size-3.5" />
                        <span>Custom</span>
                      </Button>
                    </div>

                    {productSearch.trim().length > 0 && (
                      <div className="max-h-52 overflow-y-auto rounded-xl border border-border bg-card divide-y divide-border shadow-md">
                        {catalogProducts
                          .filter((p) => {
                            const q = productSearch.trim().toLowerCase();
                            return (
                              p.title.toLowerCase().includes(q) ||
                              (p.sku && p.sku.toLowerCase().includes(q)) ||
                              p.variants.some(
                                (v) => v.sku && v.sku.toLowerCase().includes(q)
                              )
                            );
                          })
                          .slice(0, 15)
                          .map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => handleAddCatalogProduct(p)}
                              className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-secondary/70 cursor-pointer"
                            >
                              {p.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={p.imageUrl}
                                  alt={p.title}
                                  className="size-10 rounded-lg object-cover border border-border shrink-0"
                                />
                              ) : (
                                <div className="flex size-10 items-center justify-center rounded-lg bg-secondary text-muted-foreground shrink-0">
                                  <Shirt className="size-4" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold truncate">
                                  {p.title}
                                </p>
                                <p className="font-mono text-[11px] text-muted-foreground">
                                  {formatAED(p.basePrice)}
                                </p>
                              </div>
                              <Plus className="size-4 text-brand-gold-deep shrink-0" />
                            </button>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* Editable Items List */}
                  <div className="space-y-2.5">
                    {draftItems.map((it, idx) => {
                      const prod = it.productId
                        ? catalogProducts.find((p) => p.id === it.productId)
                        : undefined;
                      return (
                        <div
                          key={idx}
                          className="rounded-xl border border-border bg-background/60 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Input
                              value={it.titleSnapshot}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? { ...row, titleSnapshot: e.target.value }
                                      : row
                                  )
                                )
                              }
                              placeholder="Item title *"
                              className="h-8 text-xs font-semibold"
                            />
                            {draftItems.length > 1 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-8 px-2 text-rose-600 hover:text-rose-700"
                                onClick={() =>
                                  setDraftItems((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                          </div>

                          {prod && prod.variants.length > 1 && (
                            <Select
                              value={it.variantId ?? ""}
                              onChange={(e) => {
                                const v = prod.variants.find(
                                  (vr) => vr.id === e.target.value
                                );
                                if (!v) return;
                                setDraftItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? {
                                          ...row,
                                          variantId: v.id,
                                          skuSnapshot: v.sku,
                                          sizeSnapshot: v.size ?? "",
                                          colorSnapshot: v.color ?? "",
                                          unitPrice: v.price,
                                        }
                                      : row
                                  )
                                );
                              }}
                            >
                              {prod.variants.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.title} — {formatAED(v.price)}
                                </option>
                              ))}
                            </Select>
                          )}

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <Input
                              placeholder="Size"
                              value={it.sizeSnapshot}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? { ...row, sizeSnapshot: e.target.value }
                                      : row
                                  )
                                )
                              }
                            />
                            <Input
                              placeholder="Colour"
                              value={it.colorSnapshot}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? {
                                          ...row,
                                          colorSnapshot: e.target.value,
                                        }
                                      : row
                                  )
                                )
                              }
                            />
                            <Input
                              type="number"
                              min="1"
                              placeholder="Qty"
                              value={it.quantity}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? {
                                          ...row,
                                          quantity: Math.max(
                                            1,
                                            Number(e.target.value || 1)
                                          ),
                                        }
                                      : row
                                  )
                                )
                              }
                            />
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Price AED"
                              value={it.unitPrice}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? {
                                          ...row,
                                          unitPrice: Math.max(
                                            0,
                                            Number(e.target.value || 0)
                                          ),
                                        }
                                      : row
                                  )
                                )
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <Label className="text-xs">Discount (AED)</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={draftDiscount}
                        onChange={(e) => setDraftDiscount(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Shipping (AED)</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={draftShipping}
                        onChange={(e) => setDraftShipping(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-1 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="font-mono">
                        {formatAED(editSubtotal)}
                      </span>
                    </div>
                    {editDiscount > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Discount</span>
                        <span className="font-mono">
                          -{formatAED(editDiscount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-muted-foreground">
                      <span>Included UAE VAT (5%)</span>
                      <span className="font-mono">{formatAED(editVat)}</span>
                    </div>
                    {editShipping > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Shipping</span>
                        <span className="font-mono">
                          {formatAED(editShipping)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-border pt-2 font-semibold">
                      <span>New Total</span>
                      <span className="font-mono">{formatAED(editTotal)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 text-xs font-medium">
                      <span>Already Paid</span>
                      <span className="font-mono">
                        {formatAED(order.paidAmount)}
                      </span>
                    </div>
                    <div
                      className={`flex justify-between text-xs font-semibold ${
                        editPending > 0 ? "text-amber-800" : "text-emerald-700"
                      }`}
                    >
                      <span>New Pending Balance</span>
                      <span className="font-mono">
                        {formatAED(editPending)}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditingItems(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      disabled={savingItems}
                      onClick={handleSaveOrderItems}
                    >
                      {savingItems ? "Saving..." : "Save Order Changes"}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
            {!editingItems && order.status !== "CANCELLED" && (
              <div className="flex flex-col gap-2.5 border-t border-border bg-[#FAF2EE]/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <span className="text-xs text-muted-foreground">
                  {isDelivered
                    ? `Delivered${latestDelivery?.courierName ? ` via ${latestDelivery.courierName}` : ""}`
                    : isFulfilled
                      ? `Courier tracking active${latestDelivery?.courierName ? ` · ${latestDelivery.courierName}` : ""}`
                      : "Ready to fulfill when tailoring is complete"}
                </span>
                {!isFulfilled ? (
                  <Button
                    type="button"
                    size="sm"
                    className="h-10 w-full justify-center gap-1.5 bg-[#543825] px-4 text-xs font-semibold text-white hover:bg-[#6E4F3A] sm:h-8 sm:w-auto sm:px-3"
                    onClick={() => setShipOpen(true)}
                  >
                    <PackageCheck className="size-3.5" />
                    <span>Fulfill Order</span>
                  </Button>
                ) : (
                  !isDelivered && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={markingDelivered}
                      className="h-10 w-full justify-center gap-1.5 bg-[#543825] px-4 text-xs font-semibold text-white hover:bg-[#6E4F3A] sm:h-8 sm:w-auto sm:px-3"
                      onClick={handleMarkDelivered}
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>
                        {markingDelivered ? "Updating..." : "Mark Delivered"}
                      </span>
                    </Button>
                  )
                )}
              </div>
            )}
          </Card>

          {/* Dedicated Payment & Financial Breakdown Card */}
          <Card className="overflow-hidden border-[#D4C3BB]">
            <CardHeader className="flex flex-col gap-2.5 space-y-0 border-b border-border bg-[#FAF2EE]/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5">
              <div className="flex items-start gap-3 min-w-0 sm:items-center">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                    order.paymentStatus === "PAID"
                      ? "bg-[#DCFCE7] text-[#166534]"
                      : "bg-[#FEF3C7] text-[#78350F]"
                  }`}
                >
                  <Banknote className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">Payment</CardTitle>
                    <Badge
                      variant={
                        order.paymentStatus === "PAID"
                          ? "success"
                          : order.paymentStatus === "PARTIALLY_PAID"
                            ? "warning"
                            : "warning"
                      }
                      className="text-[11px]"
                    >
                      {order.paymentStatus === "PAID"
                        ? "Paid"
                        : order.paymentStatus === "PARTIALLY_PAID"
                          ? "Partially Paid"
                          : "Unpaid"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                    {order.paymentStatus === "PAID"
                      ? "Payment collected in full"
                      : status === "DRAFT"
                        ? "Awaiting customer payment"
                        : "Cash on Delivery (COD) · Customer pays upon delivery"}
                  </p>
                </div>
              </div>
              <span
                className={`self-start rounded-lg px-3 py-1.5 font-mono text-xs font-semibold tabular-nums shrink-0 sm:self-auto ${
                  order.paymentStatus === "PAID"
                    ? "bg-[#DCFCE7] text-[#166534]"
                    : "bg-[#FEF3C7] text-[#78350F]"
                }`}
              >
                {order.paymentStatus === "PAID"
                  ? `Paid: ${formatAED(order.paidAmount)}`
                  : `Due: ${formatAED(order.pendingAmount)}`}
              </span>
            </CardHeader>

            <CardContent className="p-5 space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal ({order.items.length} items)</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatAED(order.subtotal)}
                </span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    -{formatAED(order.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Included UAE VAT (5%)</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatAED(order.vatAmount)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Shipping</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatAED(order.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2.5 mt-1 font-semibold text-foreground">
                <span>Total</span>
                <span className="font-mono text-base tabular-nums">
                  {formatAED(order.totalAmount)}
                </span>
              </div>

              <div className="mt-2 rounded-lg border border-border bg-[#FAF2EE]/60 px-3.5 py-2.5 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Already Paid</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatAED(order.paidAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-foreground">
                    Pending Balance
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      order.pendingAmount > 0
                        ? "text-[#B45309]"
                        : "text-muted-foreground"
                    }`}
                  >
                    {formatAED(order.pendingAmount)}
                  </span>
                </div>
              </div>
            </CardContent>

            {order.status !== "CANCELLED" && order.pendingAmount > 0 && (
              <div className="flex flex-col gap-2.5 border-t border-border bg-[#FAF2EE]/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <span className="text-xs text-muted-foreground">
                  Record a payment once collected (COD, payment link, or bank transfer)
                </span>
                <Button
                  type="button"
                  size="sm"
                  className="h-10 w-full justify-center gap-1.5 bg-[#543825] px-4 text-xs font-semibold text-white hover:bg-[#6E4F3A] sm:h-8 sm:w-auto sm:px-3"
                  onClick={() => setPaymentOpen(true)}
                >
                    <CreditCard className="size-3.5" />
                    <span>Mark as Paid</span>
                  </Button>
              </div>
            )}
          </Card>

          {/* Shopify-style Order Timeline */}
          <Card className="border-[#D4C3BB]">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="size-4 text-brand-gold-deep" />
                <span>Timeline</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Timeline Comment & Attachment Composer */}
              <form
                onSubmit={handlePostTimeline}
                className="rounded-xl border border-border bg-secondary/30 p-3 space-y-2.5"
              >
                <Input
                  placeholder="Leave a comment or note on this order..."
                  value={timelineNote}
                  onChange={(e) => setTimelineNote(e.target.value)}
                />
                {timelineFile && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs">
                    <span className="truncate font-medium text-foreground">
                      {timelineFile.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTimelineFile(null)}
                      className="text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                    <Paperclip className="size-3.5 text-brand-gold-deep" />
                    <span>Attach Image / File</span>
                    <input
                      type="file"
                      accept="image/*,.pdf,.txt"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        if (f) setTimelineFile(f);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={
                      postingTimeline || (!timelineNote.trim() && !timelineFile)
                    }
                    className="h-8 min-h-8 px-3 text-xs gap-1.5"
                  >
                    <Send className="size-3" />
                    <span>{postingTimeline ? "Posting..." : "Post"}</span>
                  </Button>
                </div>
              </form>

              {timelineItems.length > 0 && (
                <div className="relative space-y-4 pl-5 before:absolute before:left-[7px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-border">
                  {timelineItems.map((ev) => {
                    const dotColor =
                      ev.tone === "success"
                        ? "bg-emerald-500 ring-emerald-100"
                        : ev.tone === "warning"
                          ? "bg-rose-500 ring-rose-100"
                          : ev.tone === "gold"
                            ? "bg-brand-gold ring-amber-100"
                            : "bg-stone-400 ring-stone-100";
                    const isImageAttachment = Boolean(
                      ev.attachmentUrl &&
                        ev.attachmentMime?.startsWith("image/")
                    );
                    const isEditingThis =
                      Boolean(ev.logId) && editingLogId === ev.logId;
                    return (
                      <div key={ev.id} className="relative space-y-1">
                        <span
                          className={`absolute -left-5 top-1.5 size-3.5 rounded-full ring-4 ${dotColor}`}
                        />
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex-1 min-w-0">
                            {isEditingThis && ev.logId ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <Input
                                  value={editingLogText}
                                  onChange={(e) =>
                                    setEditingLogText(e.target.value)
                                  }
                                  className="h-8 text-xs rounded-lg flex-1 min-w-[180px]"
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={savingLogEdit}
                                  className="h-8 px-2.5 text-xs bg-[#543825] text-white hover:bg-[#6E4F3A]"
                                  onClick={() =>
                                    handleSaveTimelineEdit(ev.logId!)
                                  }
                                >
                                  {savingLogEdit ? "Saving..." : "Save"}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-8 px-2.5 text-xs"
                                  onClick={() => {
                                    setEditingLogId(null);
                                    setEditingLogText("");
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            ) : (
                              <p className="text-xs font-semibold text-foreground">
                                {ev.title}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {new Date(ev.at).toLocaleString("en-GB", {
                                timeZone: "Asia/Dubai",
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            {ev.editable && ev.logId && !isEditingThis && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Edit comment"
                                  onClick={() => {
                                    setEditingLogId(ev.logId!);
                                    setEditingLogText(ev.rawNote ?? "");
                                  }}
                                  className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
                                >
                                  <Edit3 className="size-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete comment / attachment"
                                  onClick={() =>
                                    handleDeleteTimelineItem(ev.logId!)
                                  }
                                  className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="size-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        {ev.detail && (
                          <p className="text-xs text-muted-foreground">
                            {ev.detail}
                          </p>
                        )}
                        {ev.attachmentUrl && (
                          <div className="pt-1.5">
                            {isImageAttachment ? (
                              <a
                                href={ev.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={ev.attachmentUrl}
                                  alt={ev.attachmentName ?? "Attachment"}
                                  className="h-24 w-24 rounded-xl object-cover border border-border hover:opacity-90 transition-opacity"
                                />
                              </a>
                            ) : (
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="h-7 min-h-7 px-2.5 text-[11px] gap-1.5"
                              >
                                <a
                                  href={ev.attachmentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <FileText className="size-3" />
                                  <span>
                                    {ev.attachmentName ?? "Open File"}
                                  </span>
                                </a>
                              </Button>
                            )}
                          </div>
                        )}
                        {ev.link && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 min-h-7 px-2 text-[11px] gap-1"
                              onClick={() => {
                                navigator.clipboard.writeText(ev.link!);
                                toast({
                                  tone: "success",
                                  title: "Copied",
                                  description: "Payment link copied.",
                                });
                              }}
                            >
                              <Copy className="size-3" />
                              <span>Copy Link</span>
                            </Button>
                            <Button
                              asChild
                              size="sm"
                              variant="outline"
                              className="h-7 min-h-7 px-2 text-[11px] gap-1"
                            >
                              <a href={ev.link} target="_blank" rel="noreferrer">
                                <ExternalLink className="size-3" />
                                <span>Open Link</span>
                              </a>
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Customer, Delivery Address, Priority & Label */}
        <div className="space-y-5 lg:col-span-4">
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

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">
                Priority, Delivery &amp; Label
              </CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs"
                onClick={() => {
                  if (editingPriority) {
                    setExpectedDeliveryDate(
                      order.expectedDeliveryDate
                        ? order.expectedDeliveryDate.slice(0, 10)
                        : ""
                    );
                    setCustomLabel(order.customLabel ?? "");
                    setIsUrgent(order.isUrgent);
                  }
                  setEditingPriority((v) => !v);
                }}
              >
                <Edit3 className="size-3" />
                <span>{editingPriority ? "Cancel" : "Edit"}</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {!editingPriority ? (
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Expected Delivery
                    </span>
                    <span className="font-medium text-foreground">
                      {expectedDeliveryDate
                        ? formatDubaiDate(`${expectedDeliveryDate}T00:00:00`)
                        : "Not set"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Custom Label
                    </span>
                    {customLabel ? (
                      <Badge variant="gold" className="gap-1">
                        <Crown className="size-3" />
                        <span>{customLabel}</span>
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">None</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Priority
                    </span>
                    {isUrgent ? (
                      <Badge variant="danger" className="gap-1">
                        <Flame className="size-3" />
                        <span>Urgent Order</span>
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Standard
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="od-deliv">Expected Delivery Date</Label>
                    <DateInput
                      id="od-deliv"
                      value={expectedDeliveryDate}
                      onChange={setExpectedDeliveryDate}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label
                      htmlFor="od-label"
                      className="flex items-center gap-1.5"
                    >
                      <Tag className="size-3.5 text-brand-gold-deep" />
                      <span>Custom Label</span>
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {CUSTOM_LABEL_PRESETS.map((preset) => {
                        const Icon = preset.icon;
                        const active = customLabel === preset.value;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            onClick={() =>
                              setCustomLabel(active ? "" : preset.value)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? "border-brand-gold-deep bg-accent text-foreground"
                                : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                            }`}
                          >
                            <Icon className="size-3 text-brand-gold-deep" />
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <Input
                      id="od-label"
                      placeholder="Or type a custom label..."
                      value={customLabel}
                      onChange={(e) => setCustomLabel(e.target.value)}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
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
                    variant="default"
                    className="w-full"
                    disabled={savingPriority}
                    onClick={handleSavePriority}
                  >
                    {savingPriority ? "Saving..." : "Save Changes"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Printable UAE Tax Invoice Dialog */}
      {activeInvoice && (
        <Dialog open={invoiceOpen} onOpenChange={setInvoiceOpen}>
          <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-4 sm:p-5">
            <DialogHeader className="shrink-0 pr-8">
              <DialogTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                <span>Invoice · {activeInvoice.invoiceNumber}</span>
                <Button
                  type="button"
                  size="sm"
                  className="bg-[#543825] text-white hover:bg-[#6E4F3A]"
                  onClick={() => {
                    const ok = openPrintableContessaInvoice({
                      invoiceNumber: activeInvoice.invoiceNumber,
                      orderNumber: order.orderNumber,
                      orderedAt: order.orderedAt,
                      issuedAt: activeInvoice.issuedAt,
                      currency: activeInvoice.currency,
                      paymentStatus: order.paymentStatus,
                      source: order.source,
                      subtotal: order.subtotal,
                      discountAmount: order.discountAmount,
                      shippingFee: order.shippingFee,
                      vatAmount: order.vatAmount,
                      totalAmount: order.totalAmount,
                      paidAmount: order.paidAmount,
                      pendingAmount: order.pendingAmount,
                      tailoringNotes: order.tailoringNotes,
                      customer: {
                        fullName: order.customer.fullName,
                        phone: order.customer.phone,
                        email: order.customer.email,
                      },
                      shippingAddress: order.shippingAddress,
                      items: order.items,
                    });
                    if (!ok) {
                      toast({
                        tone: "error",
                        title: "Pop-up Blocked",
                        description:
                          "Please allow pop-ups in your browser to print or save the PDF invoice.",
                      });
                    }
                  }}
                >
                  <Printer className="size-4" />
                  <span>Print / Save PDF</span>
                </Button>
              </DialogTitle>
            </DialogHeader>

            <div className="mt-2 flex-1 overflow-hidden rounded-xl border border-[#D4C3BB] bg-white shadow-inner">
              <iframe
                title={`Invoice ${activeInvoice.invoiceNumber}`}
                srcDoc={buildContessaInvoiceHtml({
                  invoiceNumber: activeInvoice.invoiceNumber,
                  orderNumber: order.orderNumber,
                  orderedAt: order.orderedAt,
                  issuedAt: activeInvoice.issuedAt,
                  currency: activeInvoice.currency,
                  paymentStatus: order.paymentStatus,
                  source: order.source,
                  subtotal: order.subtotal,
                  discountAmount: order.discountAmount,
                  shippingFee: order.shippingFee,
                  vatAmount: order.vatAmount,
                  totalAmount: order.totalAmount,
                  paidAmount: order.paidAmount,
                  pendingAmount: order.pendingAmount,
                  tailoringNotes: order.tailoringNotes,
                  customer: {
                    fullName: order.customer.fullName,
                    phone: order.customer.phone,
                    email: order.customer.email,
                  },
                  shippingAddress: order.shippingAddress,
                  items: order.items,
                }).replace("window.print();", "")}
                className="h-[72vh] w-full border-0 bg-white"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Paymob Custom / Advance Payment Link Dialog */}
      <Dialog open={paymobDialogOpen} onOpenChange={setPaymobDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="size-4 text-brand-gold-deep" />
              <span>Create Paymob Payment Link</span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="rounded-xl border border-border bg-secondary/40 p-3 text-xs space-y-1">
              <div className="flex justify-between text-muted-foreground">
                <span>Order Total</span>
                <span className="font-mono font-semibold text-foreground">
                  {formatAED(order.totalAmount)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Already Paid</span>
                <span className="font-mono">{formatAED(order.paidAmount)}</span>
              </div>
              <div className="flex justify-between font-semibold text-foreground pt-1 border-t border-border">
                <span>Pending Balance</span>
                <span className="font-mono">
                  {formatAED(
                    order.pendingAmount > 0
                      ? order.pendingAmount
                      : order.totalAmount
                  )}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Quick Advance Presets</Label>
              <div className="grid grid-cols-3 gap-2">
                {[50, 70, 100].map((pct) => {
                  const base =
                    order.pendingAmount > 0
                      ? order.pendingAmount
                      : order.totalAmount;
                  const amt = ((base * pct) / 100).toFixed(2);
                  return (
                    <Button
                      key={pct}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setPaymobCustomAmount(amt)}
                    >
                      {pct === 100 ? "Full (100%)" : `${pct}%`}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="paymob-custom-amt">
                Payment Link Amount (AED)
              </Label>
              <Input
                id="paymob-custom-amt"
                type="number"
                min="0.01"
                max={
                  order.pendingAmount > 0
                    ? order.pendingAmount
                    : order.totalAmount
                }
                step="0.01"
                value={paymobCustomAmount}
                onChange={(e) => setPaymobCustomAmount(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPaymobDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={generatingPaymob}
                onClick={() => {
                  const amt = Number(paymobCustomAmount);
                  if (!Number.isFinite(amt) || amt <= 0) {
                    toast({
                      tone: "error",
                      title: "Invalid Amount",
                      description: "Enter an amount greater than 0 AED.",
                    });
                    return;
                  }
                  handleGeneratePaymobLink(amt);
                }}
              >
                <Link2 className="size-3.5" />
                <span>
                  {generatingPaymob ? "Creating..." : "Generate Link"}
                </span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Order Confirmation Dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Order · {order.orderNumber}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <p className="text-xs text-muted-foreground">
              Cancelling this order will send the WhatsApp cancellation template
              (and email if available) to{" "}
              <strong>{order.customer.fullName}</strong>.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="cancel-reason-preset">Cancellation Reason</Label>
              <Select
                id="cancel-reason-preset"
                value={cancelReasonPreset}
                onChange={(e) => setCancelReasonPreset(e.target.value)}
              >
                <option value="Customer requested">Customer requested</option>
                <option value="Duplicate order">Duplicate order</option>
                <option value="Out of stock">Out of stock</option>
                <option value="Payment not received">
                  Payment not received
                </option>
                <option value="Customer unreachable">
                  Customer unreachable
                </option>
                <option value="Wrong size / item">Wrong size / item</option>
                <option value="Custom reason">Custom reason</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cancel-reason">
                {cancelReasonPreset === "Custom reason"
                  ? "Custom Reason *"
                  : "Additional Details (Optional)"}
              </Label>
              <Input
                id="cancel-reason"
                placeholder={
                  cancelReasonPreset === "Custom reason"
                    ? "Enter reason why this order is being cancelled"
                    : "Optional note for timeline / audit log"
                }
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelOpen(false)}
              >
                Keep Order
              </Button>
              <Button
                type="button"
                disabled={cancelling}
                className="bg-[#B91C1C] text-white hover:bg-[#991B1B]"
                onClick={handleCancelOrder}
              >
                {cancelling ? "Cancelling..." : "Confirm Cancel"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <RecordPaymentSheet
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        preselectedOrderId={order.id}
        preselectedAmount={
          order.pendingAmount > 0 ? order.pendingAmount : order.totalAmount
        }
        onSuccess={() => router.refresh()}
      />

      <CreateDeliverySheet
        open={shipOpen}
        onOpenChange={setShipOpen}
        preselectedOrderId={order.id}
        onSuccess={() => router.refresh()}
      />

      <CreateReturnExchangeSheet
        open={returnOpen}
        onOpenChange={setReturnOpen}
        preselectedOrderId={order.id}
        onSuccess={() => router.refresh()}
      />

      <TailorOrderDialog
        open={tailorOpen}
        onOpenChange={setTailorOpen}
        orderNumber={order.orderNumber}
        orderedAt={order.orderedAt}
        expectedDeliveryDate={order.expectedDeliveryDate}
        isUrgent={order.isUrgent}
        customLabel={order.customLabel}
        tailoringNotes={order.tailoringNotes}
        items={order.items}
      />

      {/* Full-size Product Image Lightbox (Tap on Mobile / Click on Desktop) */}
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
