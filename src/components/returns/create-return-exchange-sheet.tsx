"use client";

import * as React from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Shirt,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { ErrorMessage } from "@/components/crm/form-field";
import { cn, formatAED } from "@/lib/utils";

interface ReturnableOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  items: {
    id: string;
    titleSnapshot: string;
    sizeSnapshot: string | null;
    colorSnapshot: string | null;
    quantity: number;
    unitPrice?: number;
  }[];
}

interface CatalogProduct {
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

interface SelectedItemState {
  selected: boolean;
  quantity: number;
  requestedSize: string;
  requestedColor: string;
}

interface ReplacementItemDraft {
  productId: string;
  variantId: string;
  searchQuery: string;
  pickerOpen: boolean;
  title: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

interface CreateReturnExchangeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: "return" | "exchange";
  preselectedOrderId?: string;
  onSuccess: () => void;
}

function buildInitialSelections(
  order?: ReturnableOrder
): Record<string, SelectedItemState> {
  if (!order) return {};
  const autoSelect = order.items.length === 1;
  const map: Record<string, SelectedItemState> = {};
  for (const item of order.items) {
    map[item.id] = {
      selected: autoSelect,
      quantity: Math.max(1, item.quantity),
      requestedSize: "",
      requestedColor: "",
    };
  }
  return map;
}

function emptyReplacementItem(): ReplacementItemDraft {
  return {
    productId: "",
    variantId: "",
    searchQuery: "",
    pickerOpen: false,
    title: "",
    size: "",
    color: "",
    quantity: 1,
    unitPrice: 0,
  };
}

export function CreateReturnExchangeSheet({
  open,
  onOpenChange,
  defaultType = "return",
  preselectedOrderId,
  onSuccess,
}: CreateReturnExchangeSheetProps) {
  const { toast } = useToast();
  const [orders, setOrders] = React.useState<ReturnableOrder[]>([]);
  const [products, setProducts] = React.useState<CatalogProduct[]>([]);
  const [reqType, setReqType] = React.useState<"return" | "exchange">(
    defaultType
  );
  const [orderId, setOrderId] = React.useState(preselectedOrderId ?? "");
  const [itemSelections, setItemSelections] = React.useState<
    Record<string, SelectedItemState>
  >({});
  const [replacementItems, setReplacementItems] = React.useState<
    ReplacementItemDraft[]
  >([emptyReplacementItem()]);
  const [reason, setReason] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [customPrice, setCustomPrice] = React.useState("");
  const [deliveryCharge, setDeliveryCharge] = React.useState("");
  const [generatePaymentLink, setGeneratePaymentLink] = React.useState(false);
  const [paymobResult, setPaymobResult] = React.useState<{
    url: string;
    amountAed: number;
  } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const clearAndLoad = async () => {
      const [retResult, ordResult] = await Promise.allSettled([
        fetch("/api/returns/options").then((r) => r.json()),
        fetch("/api/orders/options").then((r) => r.json()),
      ]);
      if (cancelled) return;

      if (retResult.status === "fulfilled" && retResult.value?.ok) {
        const loaded: ReturnableOrder[] = retResult.value.orders ?? [];
        setOrders(loaded);
        const targetId = preselectedOrderId || orderId;
        if (targetId) {
          const found = loaded.find((o) => o.id === targetId);
          setItemSelections(buildInitialSelections(found));
        }
      }
      if (ordResult.status === "fulfilled" && ordResult.value?.ok) {
        setProducts(ordResult.value.products ?? []);
      }
    };

    clearAndLoad();
    return () => {
      cancelled = true;
    };
  }, [open, preselectedOrderId, orderId]);

  const [prevSheetOpen, setPrevSheetOpen] = React.useState(open);
  if (open && !prevSheetOpen) {
    setPrevSheetOpen(true);
    setError(null);
    setReqType(defaultType);
    setPaymobResult(null);
  } else if (!open && prevSheetOpen) {
    setPrevSheetOpen(false);
  }

  const effectiveOrderId = preselectedOrderId || orderId;
  const selectedOrder = orders.find((o) => o.id === effectiveOrderId);

  const selectedEntries = React.useMemo(() => {
    if (!selectedOrder) return [];
    return selectedOrder.items
      .map((item) => ({
        item,
        state: itemSelections[item.id] ?? {
          selected: false,
          quantity: Math.max(1, item.quantity),
          requestedSize: "",
          requestedColor: "",
        },
      }))
      .filter((entry) => entry.state.selected);
  }, [selectedOrder, itemSelections]);

  const totalSelectedPcs = selectedEntries.reduce(
    (sum, e) => sum + e.state.quantity,
    0
  );

  const returnedValue = React.useMemo(
    () =>
      Number(
        selectedEntries
          .reduce(
            (sum, { item, state }) =>
              sum + Number(item.unitPrice ?? 0) * state.quantity,
            0
          )
          .toFixed(2)
      ),
    [selectedEntries]
  );

  const validReplacementItems = React.useMemo(
    () => replacementItems.filter((r) => r.title.trim().length > 0),
    [replacementItems]
  );

  const newValue = React.useMemo(
    () =>
      Number(
        validReplacementItems
          .reduce((sum, r) => sum + Number(r.unitPrice || 0) * r.quantity, 0)
          .toFixed(2)
      ),
    [validReplacementItems]
  );

  const priceDifference = React.useMemo(() => {
    if (validReplacementItems.length === 0) return 0;
    return Number((newValue - returnedValue).toFixed(2));
  }, [validReplacementItems.length, newValue, returnedValue]);

  const customFeeNum = Math.max(0, Number(customPrice) || 0);
  const deliveryFeeNum = Math.max(0, Number(deliveryCharge) || 0);
  const netDue = Math.max(
    0,
    Number((priceDifference + customFeeNum + deliveryFeeNum).toFixed(2))
  );

  function toggleItem(item: ReturnableOrder["items"][number]) {
    setItemSelections((prev) => {
      const current = prev[item.id] ?? {
        selected: false,
        quantity: Math.max(1, item.quantity),
        requestedSize: "",
        requestedColor: "",
      };
      return {
        ...prev,
        [item.id]: {
          ...current,
          selected: !current.selected,
        },
      };
    });
  }

  function updateItemState(
    itemId: string,
    patch: Partial<SelectedItemState>,
    maxQty: number
  ) {
    setItemSelections((prev) => {
      const current = prev[itemId] ?? {
        selected: true,
        quantity: maxQty,
        requestedSize: "",
        requestedColor: "",
      };
      const nextQty =
        patch.quantity !== undefined
          ? Math.max(1, Math.min(maxQty, patch.quantity))
          : current.quantity;
      return {
        ...prev,
        [itemId]: {
          ...current,
          ...patch,
          quantity: nextQty,
        },
      };
    });
  }

  function toggleSelectAll() {
    if (!selectedOrder) return;
    const allSelected = selectedOrder.items.every(
      (it) => itemSelections[it.id]?.selected
    );
    setItemSelections((prev) => {
      const next: Record<string, SelectedItemState> = { ...prev };
      for (const it of selectedOrder.items) {
        const cur = next[it.id] ?? {
          selected: false,
          quantity: Math.max(1, it.quantity),
          requestedSize: "",
          requestedColor: "",
        };
        next[it.id] = { ...cur, selected: !allSelected };
      }
      return next;
    });
  }

  function handleSelectReplacementProduct(idx: number, prodId: string) {
    const product = products.find((p) => p.id === prodId);
    if (!product) return;
    const firstVar = product.variants[0];
    setReplacementItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              productId: product.id,
              variantId: firstVar?.id ?? "",
              searchQuery: product.title,
              pickerOpen: false,
              title: product.title,
              size: firstVar?.size ?? "",
              color: firstVar?.color ?? "",
              unitPrice: firstVar?.price ?? product.basePrice,
            }
          : it
      )
    );
  }

  function handleSelectReplacementVariant(idx: number, varId: string) {
    const row = replacementItems[idx];
    const product = products.find((p) => p.id === row?.productId);
    const variant = product?.variants.find((v) => v.id === varId);
    if (!variant) return;
    setReplacementItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              variantId: variant.id,
              size: variant.size ?? "",
              color: variant.color ?? "",
              unitPrice: variant.price,
            }
          : it
      )
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!effectiveOrderId) {
      setError("Please select an order.");
      return;
    }

    if (selectedEntries.length === 0) {
      setError("Please select at least one garment / item.");
      return;
    }

    setSaving(true);

    try {
      const payload =
        reqType === "exchange"
          ? {
              type: "exchange",
              orderId: effectiveOrderId,
              reason,
              notes,
              customPrice: customFeeNum,
              deliveryCharge: deliveryFeeNum,
              generatePaymentLink: generatePaymentLink && netDue > 0,
              replacementItems: validReplacementItems.map((r) => ({
                title: r.title.trim(),
                size: r.size.trim(),
                color: r.color.trim(),
                quantity: r.quantity,
                unitPrice: Number(r.unitPrice || 0),
              })),
              items: selectedEntries.map(({ item, state }) => ({
                orderItemId: item.id,
                requestedSize: state.requestedSize,
                requestedColor: state.requestedColor,
                quantity: state.quantity,
              })),
            }
          : {
              type: "return",
              orderId: effectiveOrderId,
              reason,
              notes,
              items: selectedEntries.map(({ item, state }) => ({
                orderItemId: item.id,
                quantity: state.quantity,
              })),
            };

      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to submit request.");
        return;
      }

      if (data.paymobCheckoutUrl) {
        setPaymobResult({
          url: data.paymobCheckoutUrl,
          amountAed: Number(data.netDue ?? netDue),
        });
        toast({
          tone: "success",
          title: "Exchange Created & Payment Link Ready",
          description: `Paymob link generated for ${formatAED(Number(data.netDue ?? netDue))}.`,
        });
        setReason("");
        setNotes("");
        setCustomPrice("");
        setDeliveryCharge("");
        setGeneratePaymentLink(false);
        setReplacementItems([emptyReplacementItem()]);
        setItemSelections(buildInitialSelections(selectedOrder));
        onSuccess();
        return;
      }

      if (data.paymobError) {
        toast({
          tone: "error",
          title: "Exchange Saved (Payment Link Failed)",
          description: data.paymobError,
        });
      } else {
        toast({
          tone: "success",
          title:
            reqType === "exchange"
              ? "Exchange Request Created"
              : "Return Request Created",
          description: `${totalSelectedPcs} pc${totalSelectedPcs === 1 ? "" : "s"} logged in Contessa CRM.`,
        });
      }

      setReason("");
      setNotes("");
      setCustomPrice("");
      setDeliveryCharge("");
      setGeneratePaymentLink(false);
      setReplacementItems([emptyReplacementItem()]);
      setItemSelections(buildInitialSelections(selectedOrder));
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while creating request.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-2xl">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <RotateCcw className="size-4" />
            </span>
            <div>
              <SheetTitle>New Return or Exchange</SheetTitle>
              <SheetDescription>
                Select returned garments, replacement model/design, compare
                prices, and optionally generate a Paymob payment link.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {paymobResult ? (
          <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
            <div className="rounded-xl border border-brand-gold/50 bg-accent/40 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Link2 className="size-4 text-brand-gold-deep" />
                <p className="text-sm font-semibold text-foreground">
                  Exchange Paymob Payment Link Ready (
                  {formatAED(paymobResult.amountAed)})
                </p>
              </div>
              <p className="text-xs font-mono break-all text-muted-foreground bg-card p-2.5 rounded-lg border border-border">
                {paymobResult.url}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(paymobResult.url);
                    toast({
                      tone: "success",
                      title: "Copied",
                      description: "Payment link copied to clipboard.",
                    });
                  }}
                >
                  <Copy className="size-3.5" />
                  <span>Copy Link</span>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <a href={paymobResult.url} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-3.5" />
                    <span>Open Link</span>
                  </a>
                </Button>
              </div>
            </div>
            <SheetFooter>
              <Button
                type="button"
                onClick={() => {
                  setPaymobResult(null);
                  onOpenChange(false);
                }}
              >
                Done
              </Button>
            </SheetFooter>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <ErrorMessage message={error} />

              <div className="space-y-1.5">
                <Label htmlFor="ret-type">Request Type</Label>
                <Select
                  id="ret-type"
                  className="rounded-xl h-10"
                  value={reqType}
                  onChange={(e) =>
                    setReqType(e.target.value as "return" | "exchange")
                  }
                >
                  <option value="return">Return Request</option>
                  <option value="exchange">
                    Exchange (Size / Colour / Model)
                  </option>
                </Select>
              </div>

              {!preselectedOrderId && (
                <div className="space-y-1.5">
                  <Label htmlFor="ret-order">Order *</Label>
                  <Select
                    id="ret-order"
                    required
                    className="rounded-xl h-10"
                    value={orderId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setOrderId(nextId);
                      const found = orders.find((o) => o.id === nextId);
                      setItemSelections(buildInitialSelections(found));
                    }}
                  >
                    <option value="">Select order...</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} · {o.customerName}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {selectedOrder && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label>
                      1. Returned Garments *{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        ({selectedEntries.length} selected · {totalSelectedPcs}{" "}
                        pc{totalSelectedPcs === 1 ? "" : "s"})
                      </span>
                    </Label>
                    {selectedOrder.items.length > 1 && (
                      <button
                        type="button"
                        onClick={toggleSelectAll}
                        className="text-xs font-medium text-brand-gold-deep hover:underline cursor-pointer"
                      >
                        {selectedOrder.items.every(
                          (it) => itemSelections[it.id]?.selected
                        )
                          ? "Clear all"
                          : "Select all"}
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {selectedOrder.items.map((it) => {
                      const st = itemSelections[it.id] ?? {
                        selected: false,
                        quantity: Math.max(1, it.quantity),
                        requestedSize: "",
                        requestedColor: "",
                      };
                      const meta = [
                        it.sizeSnapshot ? `Size: ${it.sizeSnapshot}` : null,
                        it.colorSnapshot ? `Colour: ${it.colorSnapshot}` : null,
                        `Ordered: ×${it.quantity}`,
                        it.unitPrice !== undefined
                          ? formatAED(it.unitPrice)
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <div
                          key={it.id}
                          className={cn(
                            "rounded-xl border p-3 transition-colors",
                            st.selected
                              ? "border-[#c6972c] bg-[#faf7f0]"
                              : "border-border bg-background hover:bg-muted/30"
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => toggleItem(it)}
                              className="flex flex-1 items-start gap-2.5 text-left cursor-pointer"
                            >
                              <span
                                className={cn(
                                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                                  st.selected
                                    ? "border-[#c6972c] bg-[#c6972c] text-white"
                                    : "border-stone-300 bg-white text-transparent"
                                )}
                              >
                                <Check className="size-3.5 stroke-[2.5]" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground leading-snug">
                                  {it.titleSnapshot}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {meta}
                                </p>
                              </div>
                            </button>

                            {st.selected && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[11px] text-muted-foreground mr-0.5">
                                  Qty
                                </span>
                                <button
                                  type="button"
                                  disabled={st.quantity <= 1}
                                  onClick={() =>
                                    updateItemState(
                                      it.id,
                                      { quantity: st.quantity - 1 },
                                      it.quantity
                                    )
                                  }
                                  className="flex size-7 items-center justify-center rounded-lg border border-border bg-white text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="size-3.5" />
                                </button>
                                <span className="w-6 text-center text-xs font-semibold tabular-nums">
                                  {st.quantity}
                                </span>
                                <button
                                  type="button"
                                  disabled={st.quantity >= it.quantity}
                                  onClick={() =>
                                    updateItemState(
                                      it.id,
                                      { quantity: st.quantity + 1 },
                                      it.quantity
                                    )
                                  }
                                  className="flex size-7 items-center justify-center rounded-lg border border-border bg-white text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="size-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {st.selected && reqType === "exchange" && (
                            <div className="mt-2.5 grid grid-cols-2 gap-2.5 border-t border-[#ece3cf] pt-2.5">
                              <div className="space-y-1">
                                <Label
                                  htmlFor={`exc-size-${it.id}`}
                                  className="text-xs"
                                >
                                  Same-Model Size (Optional)
                                </Label>
                                <Input
                                  id={`exc-size-${it.id}`}
                                  className="rounded-lg h-9"
                                  placeholder="e.g. 56"
                                  value={st.requestedSize}
                                  onChange={(e) =>
                                    updateItemState(
                                      it.id,
                                      { requestedSize: e.target.value },
                                      it.quantity
                                    )
                                  }
                                />
                              </div>
                              <div className="space-y-1">
                                <Label
                                  htmlFor={`exc-color-${it.id}`}
                                  className="text-xs"
                                >
                                  Same-Model Colour (Optional)
                                </Label>
                                <Input
                                  id={`exc-color-${it.id}`}
                                  className="rounded-lg h-9"
                                  placeholder="e.g. Onyx"
                                  value={st.requestedColor}
                                  onChange={(e) =>
                                    updateItemState(
                                      it.id,
                                      { requestedColor: e.target.value },
                                      it.quantity
                                    )
                                  }
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {reqType === "exchange" && (
                <>
                  {/* Section 2: New / Replacement Model(s) */}
                  <div className="space-y-2.5 rounded-xl border border-border bg-secondary/25 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        2. New / Replacement Garment(s) (Optional)
                      </Label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-xs"
                        onClick={() =>
                          setReplacementItems((prev) => [
                            ...prev,
                            emptyReplacementItem(),
                          ])
                        }
                      >
                        <Plus className="size-3.5" />
                        <span>Add Model</span>
                      </Button>
                    </div>

                    {replacementItems.map((rep, idx) => {
                      const prod = products.find((p) => p.id === rep.productId);
                      return (
                        <div
                          key={idx}
                          className="rounded-xl border border-border bg-card p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-muted-foreground">
                              New Item #{idx + 1}
                            </span>
                            {replacementItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReplacementItems((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="inline-flex items-center gap-1 text-xs text-destructive hover:underline cursor-pointer"
                              >
                                <Trash2 className="size-3" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>

                          {products.length > 0 && (
                            <div className="relative space-y-2">
                              <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                  placeholder="Search catalog model (e.g. Alora, Hamsa, 430)..."
                                  className="pl-9 rounded-lg h-9"
                                  value={rep.searchQuery}
                                  onFocus={() =>
                                    setReplacementItems((prev) =>
                                      prev.map((it, i) =>
                                        i === idx
                                          ? { ...it, pickerOpen: true }
                                          : it
                                      )
                                    )
                                  }
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setReplacementItems((prev) =>
                                      prev.map((it, i) =>
                                        i === idx
                                          ? {
                                              ...it,
                                              searchQuery: val,
                                              pickerOpen: true,
                                            }
                                          : it
                                      )
                                    );
                                  }}
                                />
                              </div>

                              {rep.pickerOpen && (
                                <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-card shadow-lg divide-y divide-border">
                                  {products
                                    .filter((p) => {
                                      const q = rep.searchQuery
                                        .trim()
                                        .toLowerCase();
                                      if (!q) return true;
                                      return (
                                        p.title.toLowerCase().includes(q) ||
                                        (p.sku &&
                                          p.sku.toLowerCase().includes(q))
                                      );
                                    })
                                    .slice(0, 20)
                                    .map((p) => (
                                      <button
                                        key={p.id}
                                        type="button"
                                        onClick={() =>
                                          handleSelectReplacementProduct(
                                            idx,
                                            p.id
                                          )
                                        }
                                        className="flex w-full items-center gap-2.5 p-2 text-left hover:bg-secondary/70 cursor-pointer"
                                      >
                                        {p.imageUrl ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            src={p.imageUrl}
                                            alt={p.title}
                                            className="size-9 rounded object-cover border border-border shrink-0"
                                          />
                                        ) : (
                                          <div className="flex size-9 items-center justify-center rounded bg-secondary text-muted-foreground shrink-0">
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
                                      </button>
                                    ))}
                                </div>
                              )}
                            </div>
                          )}

                          {prod && prod.variants.length > 1 && (
                            <Select
                              className="rounded-lg h-9"
                              value={rep.variantId}
                              onChange={(e) =>
                                handleSelectReplacementVariant(
                                  idx,
                                  e.target.value
                                )
                              }
                            >
                              {prod.variants.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.title} — {formatAED(v.price)}
                                </option>
                              ))}
                            </Select>
                          )}

                          <Input
                            className="rounded-lg h-9"
                            placeholder="New Model / Design Title (leave blank if same model)"
                            value={rep.title}
                            onChange={(e) =>
                              setReplacementItems((prev) =>
                                prev.map((it, i) =>
                                  i === idx
                                    ? { ...it, title: e.target.value }
                                    : it
                                )
                              )
                            }
                          />

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <Input
                              className="rounded-lg h-9"
                              placeholder="New Size"
                              value={rep.size}
                              onChange={(e) =>
                                setReplacementItems((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, size: e.target.value }
                                      : it
                                  )
                                )
                              }
                            />
                            <Input
                              className="rounded-lg h-9"
                              placeholder="New Colour"
                              value={rep.color}
                              onChange={(e) =>
                                setReplacementItems((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, color: e.target.value }
                                      : it
                                  )
                                )
                              }
                            />
                            <Input
                              type="number"
                              min="1"
                              className="rounded-lg h-9"
                              placeholder="Qty"
                              value={rep.quantity}
                              onChange={(e) =>
                                setReplacementItems((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? {
                                          ...it,
                                          quantity: Math.max(
                                            1,
                                            Number(e.target.value || 1)
                                          ),
                                        }
                                      : it
                                  )
                                )
                              }
                            />
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              className="rounded-lg h-9"
                              placeholder="Price AED"
                              value={rep.unitPrice || ""}
                              onChange={(e) =>
                                setReplacementItems((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? {
                                          ...it,
                                          unitPrice: Number(
                                            e.target.value || 0
                                          ),
                                        }
                                      : it
                                  )
                                )
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Fees */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="exc-custom-price">
                        Custom Price / Fee (AED)
                      </Label>
                      <Input
                        id="exc-custom-price"
                        type="number"
                        min="0"
                        step="0.01"
                        className="rounded-xl h-10"
                        placeholder="0.00"
                        value={customPrice}
                        onChange={(e) => setCustomPrice(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="exc-delivery-charge">
                        Delivery Charges (AED)
                      </Label>
                      <Input
                        id="exc-delivery-charge"
                        type="number"
                        min="0"
                        step="0.01"
                        className="rounded-xl h-10"
                        placeholder="0.00"
                        value={deliveryCharge}
                        onChange={(e) => setDeliveryCharge(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Price Comparison Summary */}
                  <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-1.5 text-xs">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Returned Garment(s) Value</span>
                      <span className="font-mono">
                        -{formatAED(returnedValue)}
                      </span>
                    </div>
                    {validReplacementItems.length > 0 && (
                      <>
                        <div className="flex justify-between text-muted-foreground">
                          <span>New Garment(s) Value</span>
                          <span className="font-mono">
                            {formatAED(newValue)}
                          </span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>Price Difference</span>
                          <span
                            className={cn(
                              "font-mono font-medium",
                              priceDifference > 0
                                ? "text-amber-700"
                                : priceDifference < 0
                                  ? "text-emerald-700"
                                  : ""
                            )}
                          >
                            {priceDifference >= 0 ? "+" : "-"}
                            {formatAED(Math.abs(priceDifference))}
                          </span>
                        </div>
                      </>
                    )}
                    {(customFeeNum > 0 || deliveryFeeNum > 0) && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Custom + Delivery Charges</span>
                        <span className="font-mono">
                          +{formatAED(customFeeNum + deliveryFeeNum)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
                      <span>Net Balance Due</span>
                      <span className="font-mono">{formatAED(netDue)}</span>
                    </div>
                  </div>

                  {netDue > 0 && (
                    <label className="flex items-center gap-2.5 rounded-xl border border-[#c6972c]/40 bg-[#faf7f0] px-3 py-2.5 text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={generatePaymentLink}
                        onChange={(e) =>
                          setGeneratePaymentLink(e.target.checked)
                        }
                        className="size-4 accent-[#543825]"
                      />
                      <span>
                        Generate Paymob Payment Link for Net Balance (
                        {formatAED(netDue)})
                      </span>
                    </label>
                  )}
                </>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="ret-reason">Reason *</Label>
                <Input
                  id="ret-reason"
                  required
                  className="rounded-xl h-10"
                  placeholder="Size adjustment / model change / fabric issue"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ret-notes">Internal Notes</Label>
                <Input
                  id="ret-notes"
                  className="rounded-xl h-10"
                  placeholder="Courier pickup scheduled..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <SheetFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#543825] text-white hover:bg-[#6E4F3A]"
              >
                {saving
                  ? "Saving..."
                  : reqType === "exchange" && generatePaymentLink && netDue > 0
                    ? `Submit & Paymob Link · ${formatAED(netDue)}`
                    : "Submit Request"}
              </Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
