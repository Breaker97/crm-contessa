"use client";

import * as React from "react";
import {
  Banknote,
  CalendarClock,
  Camera,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  Gift,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  ReceiptText,
  Scissors,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  User,
  UserX,
} from "lucide-react";

const ORDER_SOURCE_OPTIONS = [
  { value: "WHATSAPP", label: "WhatsApp", icon: MessageSquare },
  { value: "INSTAGRAM", label: "Instagram", icon: Camera },
  { value: "DIRECT", label: "Other", icon: Store },
] as const;

const CUSTOM_LABEL_PRESETS = [
  { value: "VIP", label: "VIP", icon: Crown },
  { value: "Top Urgent", label: "Top Urgent", icon: Flame },
  { value: "Bridal", label: "Bridal", icon: Sparkles },
  { value: "Alteration", label: "Alteration", icon: Scissors },
  { value: "Gift", label: "Gift", icon: Gift },
] as const;
import { formatAED } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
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

const DELIVERY_PRESETS = [
  { value: "3", label: "3 Days" },
  { value: "5", label: "5 Days" },
  { value: "7", label: "7 Days" },
  { value: "14", label: "14 Days" },
  { value: "CUSTOM", label: "Custom" },
] as const;

function computeDubaiDateAfterDays(days: number): string {
  const target = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(target);
}

interface AddressOption {
  id: string;
  label: string | null;
  emirate: string;
  street: string;
  instructions?: string | null;
  isDefault: boolean;
}

interface ProductOption {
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

interface OrderLineDraft {
  productId: string;
  variantId: string;
  imageUrl: string | null;
  searchQuery: string;
  pickerOpen: boolean;
  titleSnapshot: string;
  skuSnapshot: string;
  sizeSnapshot: string;
  colorSnapshot: string;
  quantity: number;
  unitPrice: number;
}

interface CreateOrderSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (orderId?: string) => void;
}

export function CreateOrderSheet({
  open,
  onOpenChange,
  onSuccess,
}: CreateOrderSheetProps) {
  const { toast } = useToast();
  const [products, setProducts] = React.useState<ProductOption[]>([]);

  // Step 1: Mobile & Email lookup fields
  const [lookupPhone, setLookupPhone] = React.useState("+971 ");
  const [lookupEmail, setLookupEmail] = React.useState("");
  const [matchedCustomerId, setMatchedCustomerId] = React.useState<string | null>(
    null
  );
  const [matchedCode, setMatchedCode] = React.useState<string | null>(null);
  const [lookupState, setLookupState] = React.useState<
    "idle" | "searching" | "found" | "not_found"
  >("idle");
  const [fullName, setFullName] = React.useState("");
  const [secondaryPhone, setSecondaryPhone] = React.useState("");

  // Addresses
  const [savedAddresses, setSavedAddresses] = React.useState<AddressOption[]>([]);
  const [shippingAddressId, setShippingAddressId] = React.useState("");
  const [addingNewAddress, setAddingNewAddress] = React.useState(false);
  const [addrLabel, setAddrLabel] = React.useState("Home");
  const [addrEmirate, setAddrEmirate] = React.useState("Dubai");
  const [addrStreet, setAddrStreet] = React.useState("");
  const [addrInstructions, setAddrInstructions] = React.useState("");

  // Order meta
  const [source, setSource] = React.useState("WHATSAPP");
  const [discountType, setDiscountType] = React.useState<"AED" | "PERCENT">("AED");
  const [discountValue, setDiscountValue] = React.useState("0");
  const [shippingOption, setShippingOption] = React.useState("30");
  const [customShippingFee, setCustomShippingFee] = React.useState("");
  const includeVat = true; // Mandatory 5% UAE VAT
  const [isUrgent, setIsUrgent] = React.useState(false);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = React.useState("");
  const [deliveryPreset, setDeliveryPreset] = React.useState<
    "" | "3" | "5" | "7" | "14" | "CUSTOM"
  >("");
  const [customLabel, setCustomLabel] = React.useState("");

  function selectDeliveryPreset(preset: "3" | "5" | "7" | "14" | "CUSTOM") {
    if (deliveryPreset === preset) {
      setDeliveryPreset("");
      setExpectedDeliveryDate("");
      return;
    }
    setDeliveryPreset(preset);
    if (preset === "CUSTOM") {
      return;
    }
    setExpectedDeliveryDate(computeDubaiDateAfterDays(Number(preset)));
  }
  const [tailoringNotes, setTailoringNotes] = React.useState("");
  const [paymentOption, setPaymentOption] = React.useState<
    "COD" | "PAYMENT_LINK"
  >("COD");
  const [generatePaymentLinkForCod, setGeneratePaymentLinkForCod] =
    React.useState(false);
  const [createdLinkResult, setCreatedLinkResult] = React.useState<{
    orderId: string;
    orderNumber: string;
    totalAmount: number;
    checkoutUrl: string | null;
    paymobError: string | null;
    isDraft: boolean;
  } | null>(null);

  const [items, setItems] = React.useState<OrderLineDraft[]>([
    {
      productId: "",
      variantId: "",
      imageUrl: null,
      searchQuery: "",
      pickerOpen: false,
      titleSnapshot: "",
      skuSnapshot: "",
      sizeSnapshot: "",
      colorSnapshot: "",
      quantity: 1,
      unitPrice: 0,
    },
  ]);

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    fetch("/api/orders/options")
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) {
          setProducts(data.products ?? []);
        }
      })
      .catch(() => {});
  }, [open]);

  // Auto-lookup customer by Mobile Number or Email ID
  React.useEffect(() => {
    if (!open) return;
    const digits = lookupPhone.replace(/\D/g, "");
    const hasEmail = lookupEmail.includes("@") && lookupEmail.includes(".");
    if (digits.length < 7 && !hasEmail) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      setLookupState("searching");
      try {
        const res = await fetch("/api/customers/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: lookupPhone,
            email: lookupEmail,
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (data.customer) {
          const c = data.customer;
          setLookupState("found");
          setMatchedCustomerId(c.id);
          setMatchedCode(c.customerCode ?? null);
          setFullName(c.fullName);
          setLookupPhone(c.phone);
          setSecondaryPhone(c.secondaryPhone ?? "");
          setLookupEmail(c.email ?? "");
          setSavedAddresses(c.addresses ?? []);
          const defAddr =
            c.addresses?.find((a: AddressOption) => a.isDefault) ??
            c.addresses?.[0];
          setShippingAddressId(defAddr?.id ?? "");
          setAddingNewAddress((c.addresses ?? []).length === 0);
        } else {
          setLookupState("not_found");
          if (matchedCustomerId) {
            setMatchedCustomerId(null);
            setMatchedCode(null);
            setSavedAddresses([]);
            setShippingAddressId("");
          }
        }
      } catch {
        if (!cancelled) {
          setLookupState("idle");
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lookupPhone, lookupEmail]);

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const rawDiscount = Math.max(0, Number(discountValue || 0));
  const discount =
    discountType === "PERCENT"
      ? Number(((subtotal * Math.min(100, rawDiscount)) / 100).toFixed(2))
      : rawDiscount;
  const shipping =
    shippingOption === "CUSTOM"
      ? Math.max(0, Number(customShippingFee || 0))
      : Number(shippingOption || 0);
  const taxable = Math.max(0, subtotal - discount);
  const vat = includeVat ? Number(((taxable * 5) / 105).toFixed(2)) : 0;
  const total = Number((taxable + shipping).toFixed(2));

  function handleSelectProduct(idx: number, prodId: string) {
    const product = products.find((p) => p.id === prodId);
    if (!product) {
      setItems((prev) =>
        prev.map((it, i) =>
          i === idx
            ? {
                ...it,
                productId: "",
                variantId: "",
                imageUrl: null,
                pickerOpen: false,
              }
            : it
        )
      );
      return;
    }
    const firstVar = product.variants[0];
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              productId: product.id,
              variantId: firstVar?.id ?? "",
              imageUrl: product.imageUrl,
              searchQuery: product.title,
              pickerOpen: false,
              titleSnapshot: product.title,
              skuSnapshot: firstVar?.sku ?? product.sku ?? "",
              sizeSnapshot: firstVar?.size ?? "",
              colorSnapshot: firstVar?.color ?? "",
              unitPrice: firstVar?.price ?? product.basePrice,
            }
          : it
      )
    );
  }

  function handleSelectVariant(idx: number, varId: string) {
    const line = items[idx];
    const product = products.find((p) => p.id === line?.productId);
    const variant = product?.variants.find((v) => v.id === varId);
    if (!variant) return;
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              variantId: variant.id,
              skuSnapshot: variant.sku ?? "",
              sizeSnapshot: variant.size ?? "",
              colorSnapshot: variant.color ?? "",
              unitPrice: variant.price,
            }
          : it
      )
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        customerId: matchedCustomerId ?? undefined,
        customerEdits: matchedCustomerId
          ? {
              fullName,
              phone: lookupPhone,
              secondaryPhone,
              email: lookupEmail,
            }
          : undefined,
        newAddress:
          matchedCustomerId && (addingNewAddress || savedAddresses.length === 0) && addrStreet.trim().length >= 2
            ? {
                label: addrLabel,
                emirate: addrEmirate,
                street: addrStreet,
                instructions: addrInstructions,
              }
            : undefined,
        quickCustomer: !matchedCustomerId
          ? {
              fullName,
              phone: lookupPhone,
              secondaryPhone,
              email: lookupEmail,
              emirate: addrEmirate,
              street: addrStreet,
              instructions: addrInstructions,
            }
          : undefined,
        shippingAddressId:
          matchedCustomerId && !addingNewAddress && shippingAddressId
            ? shippingAddressId
            : undefined,
        source,
        discountType,
        discountValue: Number(discountValue || 0),
        discountAmount: discount,
        shippingFee: shipping,
        includeVat: true,
        paymentOption,
        generatePaymentLinkForCod:
          paymentOption === "COD" ? generatePaymentLinkForCod : false,
        isUrgent,
        expectedDeliveryDate,
        customLabel,
        tailoringNotes,
        items: items.map((it) => ({
          productId: it.productId || null,
          variantId: it.variantId || null,
          titleSnapshot: it.titleSnapshot,
          skuSnapshot: it.skuSnapshot || null,
          sizeSnapshot: it.sizeSnapshot || null,
          colorSnapshot: it.colorSnapshot || null,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        })),
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Unable to create order.");
        return;
      }

      const isDraft = data.order?.status === "DRAFT";
      if (data.paymobCheckoutUrl || isDraft) {
        setCreatedLinkResult({
          orderId: data.order.id,
          orderNumber: data.order.orderNumber,
          totalAmount: Number(data.order.totalAmount),
          checkoutUrl: data.paymobCheckoutUrl ?? null,
          paymobError: data.paymobError ?? null,
          isDraft,
        });
        toast({
          tone: "success",
          title: isDraft ? "Draft Order & Link Created" : "Order & Link Created",
          description: `${data.order.orderNumber} (${formatAED(
            Number(data.order.totalAmount)
          )})`,
        });
        return;
      }

      toast({
        tone: "success",
        title: "Order Created",
        description: `${data.order.orderNumber} (${formatAED(
          Number(data.order.totalAmount)
        )}) saved.`,
      });
      onOpenChange(false);
      onSuccess(data.order.id);
    } catch {
      setError("Network error while saving order.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setCreatedLinkResult(null);
        onOpenChange(next);
      }}
    >
      <SheetContent
        side="bottom"
        className={
          createdLinkResult ? "md:max-w-xl" : "md:max-w-5xl lg:max-w-6xl"
        }
      >
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <ShoppingBag className="size-4" />
            </span>
            <div>
              <SheetTitle>
                {createdLinkResult
                  ? createdLinkResult.isDraft
                    ? "Draft Order · Awaiting Payment"
                    : "Order & Payment Link Ready"
                  : "Create New Order"}
              </SheetTitle>
              <SheetDescription>
                {createdLinkResult
                  ? `${createdLinkResult.orderNumber} · ${formatAED(createdLinkResult.totalAmount)}`
                  : "Enter mobile or email first to auto-load existing customer details."}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {createdLinkResult ? (
          <div className="flex flex-1 flex-col justify-between p-5 space-y-5">
            <div className="space-y-4">
              {createdLinkResult.isDraft && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
                  Saved as a <strong>Draft Order</strong>. It will stay hidden
                  from your main Orders list and automatically confirm as soon as
                  the Paymob payment is completed.
                </div>
              )}

              {createdLinkResult.checkoutUrl ? (
                <div className="rounded-xl border border-brand-gold/40 bg-accent/35 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Link2 className="size-4 text-brand-gold-deep" />
                    <span>Paymob Payment Link</span>
                  </div>
                  <p className="break-all rounded-lg border border-border bg-card p-2.5 font-mono text-xs text-muted-foreground">
                    {createdLinkResult.checkoutUrl}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          createdLinkResult.checkoutUrl!
                        );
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
                      <a
                        href={createdLinkResult.checkoutUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink className="size-3.5" />
                        <span>Open Checkout</span>
                      </a>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  {createdLinkResult.paymobError ??
                    "Paymob link could not be generated. Check your Paymob credentials in .env."}
                </div>
              )}
            </div>

            <SheetFooter>
              <Button
                type="button"
                onClick={() => {
                  const id = createdLinkResult.orderId;
                  const isDraft = createdLinkResult.isDraft;
                  setCreatedLinkResult(null);
                  onOpenChange(false);
                  onSuccess(isDraft ? undefined : id);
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

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
              {/* LEFT COLUMN: Products & Payment (Shopify-style) */}
              <div className="space-y-5 lg:col-span-7">
                {/* Card 1: Products / Order Items */}
                <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Shirt className="size-4 text-brand-gold-deep" />
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Products
                      </Label>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setItems((prev) => [
                          ...prev,
                          {
                            productId: "",
                            variantId: "",
                            imageUrl: null,
                            searchQuery: "",
                            pickerOpen: false,
                            titleSnapshot: "",
                            skuSnapshot: "",
                            sizeSnapshot: "",
                            colorSnapshot: "",
                            quantity: 1,
                            unitPrice: 0,
                          },
                        ])
                      }
                    >
                      <Plus className="size-3.5" />
                      <span>Add Item</span>
                    </Button>
                  </div>

                  {items.map((item, idx) => {
                    const prod = products.find((p) => p.id === item.productId);
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-border bg-card p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-muted-foreground">
                            Item #{idx + 1}
                          </span>
                          <div className="flex items-center gap-3">
                            {item.skuSnapshot && (
                              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                {item.skuSnapshot}
                              </span>
                            )}
                            {items.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setItems((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline cursor-pointer"
                              >
                                <Trash2 className="size-3.5" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {products.length > 0 && (
                          <div className="relative space-y-2">
                            <div className="relative">
                              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                              <Input
                                placeholder="Search by model # (e.g. 419, 330) or name..."
                                className="pl-9 rounded-lg h-10 bg-card"
                                value={item.searchQuery}
                                onFocus={() =>
                                  setItems((prev) =>
                                    prev.map((it, i) =>
                                      i === idx
                                        ? { ...it, pickerOpen: true }
                                        : it
                                    )
                                  )
                                }
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setItems((prev) =>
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

                            {item.productId && (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border bg-card p-2.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  {item.imageUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={item.imageUrl}
                                      alt={item.titleSnapshot}
                                      className="size-12 rounded-md object-cover border border-border shrink-0"
                                    />
                                  ) : (
                                    <div className="flex size-12 items-center justify-center rounded-md bg-secondary text-muted-foreground shrink-0">
                                      <Shirt className="size-5" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-foreground truncate">
                                      {item.titleSnapshot}
                                    </p>
                                    <p className="font-mono text-xs text-muted-foreground tabular-nums">
                                      {formatAED(item.unitPrice)}
                                    </p>
                                  </div>
                                </div>
                                {prod && prod.variants.length > 1 && (
                                  <Select
                                    aria-label="Select size and price variant"
                                    className="rounded-lg h-9 sm:w-44 shrink-0"
                                    value={item.variantId}
                                    onChange={(e) =>
                                      handleSelectVariant(idx, e.target.value)
                                    }
                                  >
                                    {prod.variants.map((v) => (
                                      <option key={v.id} value={v.id}>
                                        {v.title} — {formatAED(v.price)}
                                      </option>
                                    ))}
                                  </Select>
                                )}
                              </div>
                            )}

                            {item.pickerOpen && (
                              <div className="max-h-60 overflow-y-auto rounded-xl border border-border bg-card shadow-lg divide-y divide-border">
                                {products
                                  .filter((p) => {
                                    const q = item.searchQuery
                                      .trim()
                                      .toLowerCase();
                                    if (!q) return true;
                                    return (
                                      p.title.toLowerCase().includes(q) ||
                                      (p.sku &&
                                        p.sku.toLowerCase().includes(q)) ||
                                      p.variants.some(
                                        (v) =>
                                          v.sku &&
                                          v.sku.toLowerCase().includes(q)
                                      )
                                    );
                                  })
                                  .slice(0, 25)
                                  .map((p) => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() =>
                                        handleSelectProduct(idx, p.id)
                                      }
                                      className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-secondary/70 transition-colors cursor-pointer"
                                    >
                                      {p.imageUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                          src={p.imageUrl}
                                          alt={p.title}
                                          className="size-11 rounded-lg object-cover border border-border shrink-0"
                                        />
                                      ) : (
                                        <div className="flex size-11 items-center justify-center rounded-lg bg-secondary text-muted-foreground shrink-0">
                                          <Shirt className="size-4" />
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-semibold text-foreground truncate">
                                          {p.title}
                                        </p>
                                        <p className="font-mono text-[11px] text-muted-foreground">
                                          {formatAED(p.basePrice)}
                                          {p.sku ? ` · ${p.sku}` : ""}
                                        </p>
                                      </div>
                                    </button>
                                  ))}
                                {products.filter((p) => {
                                  const q = item.searchQuery
                                    .trim()
                                    .toLowerCase();
                                  if (!q) return true;
                                  return (
                                    p.title.toLowerCase().includes(q) ||
                                    (p.sku && p.sku.toLowerCase().includes(q))
                                  );
                                }).length === 0 && (
                                  <p className="p-3 text-center text-xs text-muted-foreground">
                                    No matching model found — enter custom item
                                    below.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {!item.productId && prod && prod.variants.length > 1 && (
                          <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground">
                              Variant / Size Option
                            </label>
                            <Select
                              className="rounded-lg h-10"
                              value={item.variantId}
                              onChange={(e) =>
                                handleSelectVariant(idx, e.target.value)
                              }
                            >
                              {prod.variants.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.title} — {formatAED(v.price)}
                                </option>
                              ))}
                            </Select>
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground">
                            Item Title *
                          </label>
                          <Input
                            required
                            className="rounded-xl h-10"
                            placeholder="Garment / Item Title *"
                            value={item.titleSnapshot}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((it, i) =>
                                  i === idx
                                    ? { ...it, titleSnapshot: e.target.value }
                                    : it
                                )
                              )
                            }
                          />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground">
                              Size
                            </label>
                            <Input
                              className="rounded-xl h-10"
                              placeholder="Size"
                              value={item.sizeSnapshot}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, sizeSnapshot: e.target.value }
                                      : it
                                  )
                                )
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground">
                              Colour
                            </label>
                            <Input
                              className="rounded-xl h-10"
                              placeholder="Colour"
                              value={item.colorSnapshot}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, colorSnapshot: e.target.value }
                                      : it
                                  )
                                )
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground">
                              Qty
                            </label>
                            <Input
                              type="number"
                              min="1"
                              className="rounded-xl h-10"
                              placeholder="Qty"
                              value={item.quantity}
                              onChange={(e) =>
                                setItems((prev) =>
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
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-medium text-muted-foreground">
                              Price (AED)
                            </label>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              className="rounded-xl h-10"
                              placeholder="AED"
                              value={item.unitPrice}
                              onChange={(e) =>
                                setItems((prev) =>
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
                      </div>
                    );
                  })}
                </div>

                {/* Card 2: Payment & Pricing Summary (Shopify-style) */}
                <div className="space-y-4 rounded-xl border border-border bg-background/60 p-4">
                  <div className="flex items-center gap-2">
                    <Banknote className="size-4 text-brand-gold-deep" />
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Payment
                    </Label>
                  </div>

                  {/* Direct 2-Card Payment Option Selector: COD vs Pay by Link */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPaymentOption("COD")}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all active:scale-[0.99] cursor-pointer ${
                        paymentOption === "COD"
                          ? "border-brand-gold-deep bg-accent/60 ring-1 ring-brand-gold-deep/40 shadow-xs"
                          : "border-border bg-card hover:bg-secondary/50"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          paymentOption === "COD"
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-5"
                          aria-hidden="true"
                        >
                          <rect x="2" y="6" width="20" height="12" rx="2.5" />
                          <circle cx="12" cy="12" r="2.5" />
                          <path d="M6 10v4M18 10v4" />
                        </svg>
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          Cash on Delivery
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Confirm order immediately (COD)
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentOption("PAYMENT_LINK")}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all active:scale-[0.99] cursor-pointer ${
                        paymentOption === "PAYMENT_LINK"
                          ? "border-brand-gold-deep bg-accent/60 ring-1 ring-brand-gold-deep/40 shadow-xs"
                          : "border-border bg-card hover:bg-secondary/50"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          paymentOption === "PAYMENT_LINK"
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-5"
                          aria-hidden="true"
                        >
                          <rect x="2" y="5" width="15" height="11" rx="2" />
                          <path d="M2 9.5h15" />
                          <path d="M14 18.5h4.5a3.5 3.5 0 0 0 0-7H16" />
                          <path d="M19 15h-6" />
                        </svg>
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          Pay by Link (Paymob)
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Draft until customer completes payment
                        </p>
                      </div>
                    </button>
                  </div>

                  {paymentOption === "COD" ? (
                    <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={generatePaymentLinkForCod}
                        onChange={(e) =>
                          setGeneratePaymentLinkForCod(e.target.checked)
                        }
                        className="size-4 accent-primary"
                      />
                      <span>
                        Also generate a Paymob Payment Link for this COD order
                      </span>
                    </label>
                  ) : (
                    <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                      Saved as a Draft Order (hidden from main Orders list)
                      until Paymob confirms payment.
                    </p>
                  )}

                  {/* Discount & Shipping Controls */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-3 border-t border-border">
                    <div className="space-y-1.5">
                      <Label htmlFor="ord-disc">Discount</Label>
                      <div className="grid grid-cols-[88px_1fr] gap-2">
                        <Select
                          aria-label="Discount Type"
                          value={discountType}
                          onChange={(e) =>
                            setDiscountType(e.target.value as "AED" | "PERCENT")
                          }
                          className="rounded-xl h-10"
                        >
                          <option value="AED">AED</option>
                          <option value="PERCENT">%</option>
                        </Select>
                        <Input
                          id="ord-disc"
                          type="number"
                          min="0"
                          max={discountType === "PERCENT" ? "100" : undefined}
                          step="0.01"
                          className="rounded-xl h-10"
                          value={discountValue}
                          onChange={(e) => setDiscountValue(e.target.value)}
                        />
                      </div>
                      {discountType === "PERCENT" && discount > 0 && (
                        <p className="font-mono text-[11px] text-muted-foreground">
                          = {formatAED(discount)}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ord-ship">Shipping</Label>
                      <Select
                        id="ord-ship"
                        className="rounded-lg h-10"
                        value={shippingOption}
                        onChange={(e) => setShippingOption(e.target.value)}
                      >
                        <option value="30">AED 30 — Standard UAE Courier</option>
                        <option value="0">AED 0 — Free / Boutique Pickup</option>
                        <option value="50">AED 50 — Same-Day Express</option>
                        <option value="CUSTOM">Custom Price</option>
                      </Select>
                      {shippingOption === "CUSTOM" && (
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          className="rounded-lg h-10 mt-1.5"
                          placeholder="Enter shipping AED"
                          value={customShippingFee}
                          onChange={(e) => setCustomShippingFee(e.target.value)}
                        />
                      )}
                    </div>
                  </div>

                  {/* Live Totals Summary */}
                  <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-1.5 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="font-mono">{formatAED(subtotal)}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Discount</span>
                        <span className="font-mono">
                          -{formatAED(discount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-muted-foreground">
                      <span>Included UAE VAT (5%)</span>
                      <span className="font-mono">{formatAED(vat)}</span>
                    </div>
                    {shipping > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Shipping</span>
                        <span className="font-mono">{formatAED(shipping)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-border pt-2 font-semibold text-foreground">
                      <span>Total</span>
                      <span className="font-mono text-base">
                        {formatAED(total)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Customer & Order Details (Shopify-style) */}
              <div className="space-y-5 lg:col-span-5">
                {/* Card 3: Customer Lookup & Shipping Address */}
                <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <User className="size-4 text-brand-gold-deep" />
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Customer
                      </Label>
                    </div>
                    {lookupState === "searching" ? (
                      <Badge variant="gold" className="gap-1.5">
                        <Loader2 className="size-3 animate-spin" />
                        <span>Searching...</span>
                      </Badge>
                    ) : matchedCustomerId ? (
                      <Badge variant="success" className="gap-1">
                        <CheckCircle2 className="size-3" />
                        Existing ({matchedCode ?? "CRM"})
                      </Badge>
                    ) : lookupState === "not_found" ? (
                      <Badge variant="warning" className="gap-1">
                        <UserX className="size-3" />
                        <span>User not found in database</span>
                      </Badge>
                    ) : (
                      <Badge variant="secondary">New Customer</Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="co-phone">Primary Mobile *</Label>
                      <Input
                        id="co-phone"
                        type="tel"
                        required
                        className="rounded-xl h-10"
                        placeholder="+971 50 123 4567"
                        value={lookupPhone}
                        onChange={(e) => setLookupPhone(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="co-email">Email ID (Optional)</Label>
                      <Input
                        id="co-email"
                        type="email"
                        className="rounded-xl h-10"
                        placeholder="customer@example.com"
                        value={lookupEmail}
                        onChange={(e) => setLookupEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="co-name">Full Name *</Label>
                      <Input
                        id="co-name"
                        required
                        className="rounded-xl h-10"
                        placeholder="e.g. Mariam Al Maktoum"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="co-sec-phone">Secondary Mobile</Label>
                      <Input
                        id="co-sec-phone"
                        type="tel"
                        className="rounded-xl h-10"
                        placeholder="Optional secondary number"
                        value={secondaryPhone}
                        onChange={(e) => setSecondaryPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Saved Delivery Addresses or Add New Address */}
                  <div className="space-y-2 pt-2 border-t border-border">
                    <div className="flex items-center justify-between">
                      <Label className="flex items-center gap-1.5 text-xs">
                        <MapPin className="size-3.5 text-brand-gold-deep" />
                        Shipping Address
                      </Label>
                      {matchedCustomerId && savedAddresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setAddingNewAddress((v) => !v)}
                          className="text-xs font-medium text-brand-gold-deep hover:underline cursor-pointer"
                        >
                          {addingNewAddress
                            ? "Choose Saved Address"
                            : "+ Add New Address"}
                        </button>
                      )}
                    </div>

                    {matchedCustomerId &&
                    savedAddresses.length > 0 &&
                    !addingNewAddress ? (
                      <Select
                        className="rounded-xl h-10"
                        value={shippingAddressId}
                        onChange={(e) => setShippingAddressId(e.target.value)}
                      >
                        {savedAddresses.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label ?? "Address"} — {a.emirate}: {a.street}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Select
                          className="rounded-xl h-10"
                          value={addrEmirate}
                          onChange={(e) => setAddrEmirate(e.target.value)}
                        >
                          <option value="Dubai">Dubai</option>
                          <option value="Abu Dhabi">Abu Dhabi</option>
                          <option value="Sharjah">Sharjah</option>
                          <option value="Ajman">Ajman</option>
                          <option value="Ras Al Khaimah">Ras Al Khaimah</option>
                          <option value="Fujairah">Fujairah</option>
                          <option value="Umm Al Quwain">Umm Al Quwain</option>
                          <option value="GCC">GCC International</option>
                        </Select>
                        <Input
                          className="rounded-xl h-10"
                          placeholder="Label (Home / Office)"
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                        />
                        <Input
                          className="sm:col-span-2 rounded-xl h-10"
                          placeholder="Full Street / Villa / Building Address"
                          value={addrStreet}
                          onChange={(e) => setAddrStreet(e.target.value)}
                        />
                        <Input
                          className="sm:col-span-2 rounded-xl h-10"
                          placeholder="Delivery instructions (optional)"
                          value={addrInstructions}
                          onChange={(e) => setAddrInstructions(e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Card 4: Order Details, Scheduling, Tags & Notes */}
                <div className="space-y-3.5 rounded-xl border border-border bg-background/60 p-4">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="size-4 text-brand-gold-deep" />
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Order Details &amp; Notes
                    </Label>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label>Order Source</Label>
                      <div className="grid grid-cols-3 gap-2">
                        {ORDER_SOURCE_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = source === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setSource(opt.value)}
                              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                                active
                                  ? "border-brand-gold-deep bg-accent text-foreground shadow-2xs"
                                  : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                              }`}
                            >
                              <Icon className="size-3.5 text-brand-gold-deep shrink-0" />
                              <span className="truncate">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="ord-deliv-date">
                          Expected Delivery Date
                        </Label>
                        {expectedDeliveryDate && deliveryPreset !== "CUSTOM" && (
                          <span className="font-mono text-[11px] font-medium text-brand-gold-deep">
                            {expectedDeliveryDate.split("-").reverse().join("/")}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                        {DELIVERY_PRESETS.map((opt) => {
                          const active = deliveryPreset === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => selectDeliveryPreset(opt.value)}
                              className={`inline-flex h-8 items-center justify-center rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer ${
                                active
                                  ? "border-brand-gold-deep bg-accent text-foreground shadow-2xs"
                                  : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      {deliveryPreset === "CUSTOM" && (
                        <DateInput
                          id="ord-deliv-date"
                          value={expectedDeliveryDate}
                          onChange={setExpectedDeliveryDate}
                        />
                      )}
                    </div>
                  </div>
                  {expectedDeliveryDate && (
                    <p className="text-[11px] text-muted-foreground">
                      Auto WhatsApp &amp; Email alert 2 days before at 9:00 AM
                      if unfulfilled.
                    </p>
                  )}

                  <label className="flex items-center gap-2.5 rounded-lg border border-[#B91C1C]/25 bg-[#FEF2F2] px-3 py-2.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isUrgent}
                      onChange={(e) => setIsUrgent(e.target.checked)}
                      className="size-4 accent-[#B91C1C]"
                    />
                    <span className="text-[#991B1B]">
                      Mark as URGENT Piece (Priority badge on Dashboard &amp;
                      Orders)
                    </span>
                  </label>

                  <div className="space-y-2">
                    <Label
                      htmlFor="ord-label"
                      className="flex items-center gap-1.5"
                    >
                      <Tag className="size-3.5 text-brand-gold-deep" />
                      <span>Custom Label (Optional)</span>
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
                            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? "border-brand-gold-deep bg-accent text-foreground shadow-2xs"
                                : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                            }`}
                          >
                            <Icon className="size-3.5 text-brand-gold-deep" />
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <Input
                      id="ord-label"
                      className="rounded-xl h-10"
                      placeholder="Or type a custom label..."
                      value={customLabel}
                      onChange={(e) => setCustomLabel(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ord-tailor">
                      Tailoring / Measurement Notes
                    </Label>
                    <textarea
                      id="ord-tailor"
                      rows={2}
                      placeholder="Abaya length 54, sleeve 28, custom piping..."
                      value={tailoringNotes}
                      onChange={(e) => setTailoringNotes(e.target.value)}
                      className="w-full rounded-xl border border-input bg-card px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <SheetFooter className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
              <ReceiptText className="size-4 shrink-0" />
              <span>
                {items.length} {items.length === 1 ? "item" : "items"} ·{" "}
                {paymentOption === "PAYMENT_LINK"
                  ? "Paymob Draft"
                  : "Cash on Delivery"}
                {deliveryPreset
                  ? ` · Est. ${deliveryPreset === "CUSTOM" ? "Custom Date" : `${deliveryPreset} Days`}`
                  : ""}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto">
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
                  ? "Creating..."
                  : paymentOption === "PAYMENT_LINK"
                    ? `Create Draft & Paymob Link · ${formatAED(total)}`
                    : `Create Order · ${formatAED(total)}`}
              </Button>
            </div>
          </SheetFooter>
        </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
