"use client";

import * as React from "react";
import { PackageCheck } from "lucide-react";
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

interface ShippableOrderOption {
  id: string;
  orderNumber: string;
  customerName: string;
  emirate: string;
}

interface CreateDeliverySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  preselectedOrderId?: string;
}

export function CreateDeliverySheet({
  open,
  onOpenChange,
  onSuccess,
  preselectedOrderId,
}: CreateDeliverySheetProps) {
  const { toast } = useToast();
  const [orders, setOrders] = React.useState<ShippableOrderOption[]>([]);
  const [orderId, setOrderId] = React.useState(preselectedOrderId ?? "");
  const [courierName, setCourierName] = React.useState("Al Qimmah Express");
  const [trackingNumber, setTrackingNumber] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    fetch("/api/shipping/options")
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) setOrders(data.orders ?? []);
      })
      .catch(() => {});
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/shipping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: preselectedOrderId || orderId,
          courierName,
          trackingNumber,
          awbUrl: "",
          status: "IN_TRANSIT",
          shippingCost: 0,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to fulfill order.");
        return;
      }

      toast({
        tone: "success",
        title: "Order Fulfilled",
        description: `${courierName} selected · Email & WhatsApp notification sent.`,
      });
      setTrackingNumber("");
      setNotes("");
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while creating shipment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <PackageCheck className="size-4" />
            </span>
            <div>
              <SheetTitle>Fulfill Order</SheetTitle>
              <SheetDescription>
                Assign courier and tracking number to fulfill this order.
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

            {!preselectedOrderId && (
              <div className="space-y-1.5">
                <Label htmlFor="ship-order">Order *</Label>
                <Select
                  id="ship-order"
                  required
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                >
                  <option value="">Select order...</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} · {o.customerName} ({o.emirate})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="ship-courier">Courier *</Label>
              <Select
                id="ship-courier"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
              >
                <option value="Al Qimmah Express">Al Qimmah Express</option>
                <option value="DHL Express">DHL Express</option>
                <option value="Aramex">Aramex</option>
                <option value="In-House Driver">In-House Driver</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ship-trk">Tracking Number</Label>
              <Input
                id="ship-trk"
                placeholder="Enter tracking number"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ship-notes">Fulfillment Notes</Label>
              <Input
                id="ship-notes"
                placeholder="Optional note (e.g. Same-day Dubai courier)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <p className="rounded-xl border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
              Customer will automatically receive an Email and WhatsApp update
              that their order is on the way.
            </p>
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
              <PackageCheck className="size-4" />
              <span>{saving ? "Fulfilling..." : "Fulfill Order"}</span>
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
