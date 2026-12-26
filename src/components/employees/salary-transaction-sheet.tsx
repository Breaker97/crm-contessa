"use client";

import * as React from "react";
import { MinusCircle, PlusCircle, Wallet } from "lucide-react";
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

const REASONS_BY_TYPE: Record<string, readonly string[]> = {
  DEDUCTION: [
    "Absent",
    "Late Arrival",
    "Half Day",
    "Unpaid Leave",
    "Salary Advance",
    "Loan Repayment",
    "Damage / Loss",
    "Other",
  ],
  ADDITION: [
    "Previous Salary Balance",
    "Overtime",
    "Bonus",
    "Allowance Adjustment",
    "Other",
  ],
  PAYMENT: [
    "Monthly Salary Paid",
    "Partial Salary Payment",
    "Final Settlement",
    "Other",
  ],
};

interface EmployeeOption {
  id: string;
  fullName: string;
  employeeCode: string | null;
}

interface SalaryTransactionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  fixedEmployeeId?: string;
  fixedEmployeeName?: string;
  employees?: EmployeeOption[];
  defaultType?: "DEDUCTION" | "ADDITION" | "PAYMENT";
  initialTransaction?: {
    id: string;
    employeeId: string;
    transactionType: string;
    reason: string;
    amount: number;
    transactionDate: string;
    notes: string | null;
  } | null;
}

export function SalaryTransactionSheet({
  open,
  onOpenChange,
  onSuccess,
  fixedEmployeeId,
  fixedEmployeeName,
  employees = [],
  defaultType = "DEDUCTION",
  initialTransaction,
}: SalaryTransactionSheetProps) {
  const { toast } = useToast();
  const isEdit = Boolean(initialTransaction);
  const initialType = (initialTransaction?.transactionType ??
    defaultType) as "DEDUCTION" | "ADDITION" | "PAYMENT";
  const presetList = REASONS_BY_TYPE[initialType] ?? REASONS_BY_TYPE.DEDUCTION;
  const isPresetReason =
    initialTransaction && presetList.includes(initialTransaction.reason);

  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState(
    initialTransaction?.employeeId ?? fixedEmployeeId ?? employees[0]?.id ?? ""
  );
  const [transactionType, setTransactionType] = React.useState<
    "DEDUCTION" | "ADDITION" | "PAYMENT"
  >(initialType);
  const [reasonChoice, setReasonChoice] = React.useState(
    initialTransaction
      ? isPresetReason
        ? initialTransaction.reason
        : "Other"
      : REASONS_BY_TYPE[defaultType][0]
  );
  const [customReason, setCustomReason] = React.useState(
    initialTransaction && !isPresetReason ? initialTransaction.reason : ""
  );
  const [amount, setAmount] = React.useState(
    initialTransaction ? String(initialTransaction.amount) : ""
  );
  const [transactionDate, setTransactionDate] = React.useState(
    initialTransaction
      ? initialTransaction.transactionDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = React.useState(initialTransaction?.notes ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  const targetEmployeeId =
    initialTransaction?.employeeId ?? fixedEmployeeId ?? selectedEmployeeId;
  const resolvedReason =
    reasonChoice === "Other" ? customReason.trim() : reasonChoice;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!targetEmployeeId) {
      setError("Please select an employee.");
      return;
    }
    if (!resolvedReason) {
      setError("Please select or enter a reason.");
      return;
    }

    setError(null);
    setSaving(true);

    try {
      const url = isEdit
        ? `/api/employees/${targetEmployeeId}/balance-sheet/${initialTransaction!.id}`
        : `/api/employees/${targetEmployeeId}/balance-sheet`;
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionType,
          reason: resolvedReason,
          amount: Number(amount || 0),
          transactionDate,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save entry.");
        return;
      }

      toast({
        tone: "success",
        title: isEdit ? "Entry Updated" : "Balance Sheet Updated",
        description: `${resolvedReason} (${transactionType}) ${isEdit ? "updated" : "recorded"}.`,
      });
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while saving balance sheet entry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="bottom" className="md:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              {transactionType === "DEDUCTION" ? (
                <MinusCircle className="size-4" />
              ) : transactionType === "ADDITION" ? (
                <PlusCircle className="size-4" />
              ) : (
                <Wallet className="size-4" />
              )}
            </span>
            <div>
              <SheetTitle>Salary Balance Sheet Entry</SheetTitle>
              <SheetDescription>
                {fixedEmployeeName
                  ? `Record deduction, addition, or payment for ${fixedEmployeeName}.`
                  : "Record salary deduction, addition, or payment."}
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

            {!fixedEmployeeId && !isEdit && (
              <div className="space-y-1.5">
                <Label htmlFor="bs-emp">Employee *</Label>
                <Select
                  id="bs-emp"
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName}
                      {emp.employeeCode ? ` (${emp.employeeCode})` : ""}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="bs-type">Action Type *</Label>
              <Select
                id="bs-type"
                value={transactionType}
                onChange={(e) => {
                  const next = e.target.value as
                    | "DEDUCTION"
                    | "ADDITION"
                    | "PAYMENT";
                  setTransactionType(next);
                  setReasonChoice(REASONS_BY_TYPE[next][0]);
                  setCustomReason("");
                }}
              >
                <option value="DEDUCTION">Salary Deduction (-)</option>
                <option value="ADDITION">Addition / Bonus (+)</option>
                <option value="PAYMENT">Salary Paid / Settlement (-)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bs-reason">Reason *</Label>
              <Select
                id="bs-reason"
                value={reasonChoice}
                onChange={(e) => setReasonChoice(e.target.value)}
              >
                {REASONS_BY_TYPE[transactionType].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </div>

            {reasonChoice === "Other" && (
              <div className="space-y-1.5">
                <Label htmlFor="bs-custom-reason">Custom Reason *</Label>
                <Input
                  id="bs-custom-reason"
                  required
                  placeholder="Enter reason..."
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="bs-amount">Amount (AED) *</Label>
                <Input
                  id="bs-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bs-date">Date *</Label>
                <DateInput
                  id="bs-date"
                  required
                  value={transactionDate}
                  onChange={setTransactionDate}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bs-notes">Notes</Label>
              <Input
                id="bs-notes"
                placeholder="Optional details (e.g. Absent on 24/12)"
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
              {saving ? "Saving..." : "Save Entry"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
