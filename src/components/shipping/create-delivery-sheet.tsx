"use client";

import * as React from "react";
import { Truck } from "lucide-react";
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
  const [courierName, setCourierName] = React.useState("Aramex");
  const [trackingNumber, setTrackingNumber] = React.useState("");
  const [awbUrl, setAwbUrl] = React.useState("");
  const [status, setStatus] = React.useState("LABEL_CREATED");
  const [shippingCost, setShippingCost] = React.useState("0");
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
          awbUrl,
          status,
          shippingCost: Number(shippingCost || 0),
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to create shipment.");
        return;
      }

      toast({
        tone: "success",
        title: "Shipment Created",
        description: `${courierName} shipment logged.`,
      });
      setTrackingNumber("");
      setAwbUrl("");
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
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <Truck className="size-4" />
            </span>
            <div>
              <SheetTitle>Create Shipment / Dispatch</SheetTitle>
              <SheetDescription>
                Assign UAE or GCC courier, AWB, and tracking status.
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

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ship-courier">Courier *</Label>
                <Select
                  id="ship-courier"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                >
                  <option value="Aramex">Aramex</option>
                  <option value="Quiqup">Quiqup</option>
                  <option value="DHL Express">DHL Express</option>
                  <option value="Fetchr">Fetchr</option>
                  <option value="SMSA Express">SMSA Express</option>
                  <option value="In-House Driver">In-House Driver</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ship-status">Status</Label>
                <Select
                  id="ship-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="PENDING">Pending</option>
                  <option value="LABEL_CREATED">Label Created</option>
                  <option value="PICKED_UP">Picked Up</option>
                  <option value="IN_TRANSIT">In Transit</option>
                  <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                  <option value="DELIVERED">Delivered</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ship-trk">Tracking / AWB #</Label>
                <Input
                  id="ship-trk"
                  placeholder="AWB-12345678"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ship-cost">Courier Cost (AED)</Label>
                <Input
                  id="ship-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={shippingCost}
                  onChange={(e) => setShippingCost(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ship-url">AWB / Tracking URL</Label>
              <Input
                id="ship-url"
                type="url"
                placeholder="https://..."
                value={awbUrl}
                onChange={(e) => setAwbUrl(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ship-notes">Dispatch Notes</Label>
              <Input
                id="ship-notes"
                placeholder="Same-day Dubai courier, fragile packaging"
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
              {saving ? "Saving..." : "Create Shipment"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
