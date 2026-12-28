"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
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

interface CreateReturnExchangeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: "return" | "exchange";
  preselectedOrderId?: string;
  onSuccess: () => void;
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
  const [orderItemId, setOrderItemId] = React.useState("");
  const [requestedSize, setRequestedSize] = React.useState("");
  const [requestedColor, setRequestedColor] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    fetch("/api/returns/options")
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) setOrders(data.orders ?? []);
      })
      .catch(() => {});
  }, [open, defaultType]);

  const effectiveOrderId = preselectedOrderId || orderId;
  const selectedOrder = orders.find((o) => o.id === effectiveOrderId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload =
        reqType === "exchange"
          ? {
              type: "exchange",
              orderId: effectiveOrderId,
              reason,
              notes,
              items: [
                {
                  orderItemId,
                  requestedSize,
                  requestedColor,
                  quantity: 1,
                },
              ],
            }
          : {
              type: "return",
              orderId: effectiveOrderId,
              reason,
              notes,
              items: [
                {
                  orderItemId,
                  quantity: 1,
                },
              ],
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
        description: "Logged in Contessa CRM.",
      });
      setReason("");
      setNotes("");
      setRequestedSize("");
      setRequestedColor("");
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
      <SheetContent side="bottom" className="md:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <RotateCcw className="size-4" />
            </span>
            <div>
              <SheetTitle>New Return or Exchange</SheetTitle>
              <SheetDescription>
                Log a garment return, size exchange, or tailoring alteration.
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
                    setOrderItemId(found?.items[0]?.id ?? "");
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
              <div className="space-y-1.5">
                <Label htmlFor="ret-item">Garment / Item *</Label>
                <Select
                  id="ret-item"
                  required
                  value={orderItemId}
                  onChange={(e) => setOrderItemId(e.target.value)}
                >
                  {selectedOrder.items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.titleSnapshot}
                      {it.sizeSnapshot ? ` (${it.sizeSnapshot})` : ""}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {reqType === "exchange" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="exc-size">Requested Size</Label>
                  <Input
                    id="exc-size"
                    placeholder="e.g. 56"
                    value={requestedSize}
                    onChange={(e) => setRequestedSize(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exc-color">Requested Colour</Label>
                  <Input
                    id="exc-color"
                    placeholder="e.g. Onyx"
                    value={requestedColor}
                    onChange={(e) => setRequestedColor(e.target.value)}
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
