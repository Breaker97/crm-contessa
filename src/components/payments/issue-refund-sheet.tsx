"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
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
  netPaid: number;
}

interface IssueRefundSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  preselectedOrderId?: string;
}

export function IssueRefundSheet({
  open,
  onOpenChange,
  onSuccess,
  preselectedOrderId,
}: IssueRefundSheetProps) {
  const { toast } = useToast();
  const [orders, setOrders] = React.useState<PayableOrderOption[]>([]);
  const [orderId, setOrderId] = React.useState(preselectedOrderId ?? "");
  const [amount, setAmount] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    fetch("/api/payments/options")
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) {
          setOrders(
            (data.orders ?? []).filter(
              (o: PayableOrderOption) => o.netPaid > 0
            )
          );
        }
      })
      .catch(() => {});
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/payments/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: preselectedOrderId || orderId,
          amount: Number(amount),
          reason,
          reference,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to issue refund.");
        return;
      }

      toast({
        tone: "success",
        title: "Refund Issued",
        description: `${formatAED(Number(amount))} refunded.`,
      });
      setAmount("");
      setReason("");
      setReference("");
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while issuing refund.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
              <RotateCcw className="size-4" />
            </span>
            <div>
              <SheetTitle>Issue Refund</SheetTitle>
              <SheetDescription>
                Log a customer refund and update order payment status.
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
                <Label htmlFor="ref-order">Paid Order *</Label>
                <Select
                  id="ref-order"
                  required
                  value={orderId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setOrderId(nextId);
                    const found = orders.find((o) => o.id === nextId);
                    if (found) setAmount(String(found.netPaid));
                  }}
                >
                  <option value="">Select paid order...</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} · {o.customerName} (Paid:{" "}
                      {formatAED(o.netPaid)})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="ref-amount">Refund Amount (AED) *</Label>
              <Input
                id="ref-amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ref-reason">Reason *</Label>
              <Input
                id="ref-reason"
                required
                placeholder="Order cancelled / size unavailable / return"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ref-ref">Bank / Gateway Reference</Label>
              <Input
                id="ref-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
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
            <Button type="submit" variant="destructive" disabled={saving}>
              {saving ? "Processing..." : "Issue Refund"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
