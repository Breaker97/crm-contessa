"use client";

import * as React from "react";
import { CreditCard } from "lucide-react";
import { formatAED } from "@/lib/utils";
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

interface PayableOrderOption {
  id: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  netPaid: number;
  balanceDue: number;
}

interface RecordPaymentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  preselectedOrderId?: string;
  preselectedAmount?: number;
}

export function RecordPaymentSheet({
  open,
  onOpenChange,
  onSuccess,
  preselectedOrderId,
  preselectedAmount,
}: RecordPaymentSheetProps) {
  const { toast } = useToast();
  const [orders, setOrders] = React.useState<PayableOrderOption[]>([]);
  const [orderId, setOrderId] = React.useState(preselectedOrderId ?? "");
  const [method, setMethod] = React.useState("COD");
  const [status, setStatus] = React.useState("PAID");
  const [amount, setAmount] = React.useState(
    preselectedAmount ? String(preselectedAmount) : ""
  );
  const [reference, setReference] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [prevOpen, setPrevOpen] = React.useState(open);

  if (open && !prevOpen) {
    setPrevOpen(true);
    if (preselectedOrderId) {
      setOrderId(preselectedOrderId);
    }
    setAmount(
      preselectedAmount !== undefined && preselectedAmount > 0
        ? preselectedAmount.toFixed(2)
        : ""
    );
    setReference("");
    setNotes("");
    setError(null);
  } else if (!open && prevOpen) {
    setPrevOpen(false);
  }

  React.useEffect(() => {
    if (!open) return;
    fetch("/api/payments/options")
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) {
          setOrders(data.orders ?? []);
        }
      })
      .catch(() => {});
  }, [open]);

  const selectedOrder = orders.find((o) => o.id === orderId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: preselectedOrderId || orderId,
          method,
          status,
          amount: Number(amount),
          reference,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to record payment.");
        return;
      }

      toast({
        tone: "success",
        title: "Payment Recorded",
        description: `${formatAED(Number(amount))} recorded (${method}).`,
      });
      setReference("");
      setNotes("");
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while recording payment.");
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
              <CreditCard className="size-4" />
            </span>
            <div>
              <SheetTitle>Record Payment</SheetTitle>
              <SheetDescription>
                Log COD, bank transfer, payment link, or card settlement.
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
                <Label htmlFor="pay-order">Order *</Label>
                <Select
                  id="pay-order"
                  required
                  value={orderId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setOrderId(nextId);
                    const found = orders.find((o) => o.id === nextId);
                    if (found && found.balanceDue > 0) {
                      setAmount(String(found.balanceDue));
                    }
                  }}
                >
                  <option value="">Select order...</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} · {o.customerName} (Due:{" "}
                      {formatAED(o.balanceDue)})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {selectedOrder && (
              <div className="rounded-xl bg-secondary/50 p-3 text-xs flex justify-between">
                <span className="text-muted-foreground">
                  Total: {formatAED(selectedOrder.totalAmount)}
                </span>
                <span className="font-semibold text-foreground">
                  Balance Due: {formatAED(selectedOrder.balanceDue)}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pay-method">Method</Label>
                <Select
                  id="pay-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option value="COD">Cash on Delivery</option>
                  <option value="PAYMENT_LINK">Payment Link</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CARD">Card / POS</option>
                  <option value="CASH">Cash (Atelier)</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pay-status">Status</Label>
                <Select
                  id="pay-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="PAID">Paid</option>
                  <option value="PENDING">Pending</option>
                  <option value="FAILED">Failed</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-amount">Amount (AED) *</Label>
              <Input
                id="pay-amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-ref">Reference / Transaction ID</Label>
              <Input
                id="pay-ref"
                placeholder="e.g. AWB-COD-9921 or Bank Ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-notes">Notes</Label>
              <Input
                id="pay-notes"
                placeholder="Optional deposit or settlement note"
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
              {saving ? "Saving..." : "Record Payment"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
