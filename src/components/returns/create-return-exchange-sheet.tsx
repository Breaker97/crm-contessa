"use client";

import * as React from "react";
import { Check, Minus, Plus, RotateCcw } from "lucide-react";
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
import { cn } from "@/lib/utils";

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
  }[];
}

interface SelectedItemState {
  selected: boolean;
  quantity: number;
  requestedSize: string;
  requestedColor: string;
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

export function CreateReturnExchangeSheet({
  open,
  onOpenChange,
  defaultType = "return",
  preselectedOrderId,
  onSuccess,
}: CreateReturnExchangeSheetProps) {
  const { toast } = useToast();
  const [orders, setOrders] = React.useState<ReturnableOrder[]>([]);
  const [reqType, setReqType] = React.useState<"return" | "exchange">(
    defaultType
  );
  const [orderId, setOrderId] = React.useState(preselectedOrderId ?? "");
  const [itemSelections, setItemSelections] = React.useState<
    Record<string, SelectedItemState>
  >({});
  const [reason, setReason] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [customPrice, setCustomPrice] = React.useState("");
  const [deliveryCharge, setDeliveryCharge] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    fetch("/api/returns/options")
      .then((r) => r.json())
      .then((data) => {
        setError(null);
        setReqType(defaultType);
        if (data.ok) {
          const loaded: ReturnableOrder[] = data.orders ?? [];
          setOrders(loaded);
          const targetId = preselectedOrderId || orderId;
          if (targetId) {
            const found = loaded.find((o) => o.id === targetId);
            setItemSelections(buildInitialSelections(found));
          }
        }
      })
      .catch(() => {});
  }, [open, defaultType, preselectedOrderId, orderId]);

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
              customPrice: Number(customPrice) || 0,
              deliveryCharge: Number(deliveryCharge) || 0,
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

      toast({
        tone: "success",
        title:
          reqType === "exchange"
            ? "Exchange Request Created"
            : "Return Request Created",
        description: `${totalSelectedPcs} pc${totalSelectedPcs === 1 ? "" : "s"} logged in Contessa CRM.`,
      });
      setReason("");
      setNotes("");
      setCustomPrice("");
      setDeliveryCharge("");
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
      <SheetContent side="bottom" className="md:max-w-lg">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <RotateCcw className="size-4" />
            </span>
            <div>
              <SheetTitle>New Return or Exchange</SheetTitle>
              <SheetDescription>
                Select one or more garments and quantities to return or exchange.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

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
                value={reqType}
                onChange={(e) =>
                  setReqType(e.target.value as "return" | "exchange")
                }
              >
                <option value="return">Return Request</option>
                <option value="exchange">Size / Colour Exchange</option>
              </Select>
            </div>

            {!preselectedOrderId && (
              <div className="space-y-1.5">
                <Label htmlFor="ret-order">Order *</Label>
                <Select
                  id="ret-order"
                  required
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
                    Garments / Items *{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({selectedEntries.length} selected · {totalSelectedPcs} pc
                      {totalSelectedPcs === 1 ? "" : "s"})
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
                          <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[#ece3cf] pt-2.5">
                            <div className="space-y-1">
                              <Label
                                htmlFor={`exc-size-${it.id}`}
                                className="text-xs"
                              >
                                Requested Size
                              </Label>
                              <Input
                                id={`exc-size-${it.id}`}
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
                                Requested Colour
                              </Label>
                              <Input
                                id={`exc-color-${it.id}`}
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
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="exc-custom-price">Custom Price (AED)</Label>
                  <Input
                    id="exc-custom-price"
                    type="number"
                    min="0"
                    step="0.01"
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
                    placeholder="0.00"
                    value={deliveryCharge}
                    onChange={(e) => setDeliveryCharge(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="ret-reason">Reason *</Label>
              <Input
                id="ret-reason"
                required
                placeholder="Size adjustment / length alteration / fabric issue"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ret-notes">Internal Notes</Label>
              <Input
                id="ret-notes"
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
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Submit Request"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
