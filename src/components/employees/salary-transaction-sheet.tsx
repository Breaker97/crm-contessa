"use client";

import * as React from "react";
import { Calculator, MinusCircle, PlusCircle, Wallet } from "lucide-react";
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
    "Vacation / Pro-Rata Leave",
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
    "Monthly Salary",
    "Previous Salary Balance",
    "Overtime",
    "Bonus",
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
  baseSalary?: number;
}

interface SalaryTransactionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  fixedEmployeeId?: string;
  fixedEmployeeName?: string;
  fixedMonthlySalary?: number;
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
  fixedMonthlySalary,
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
  const [daysMode, setDaysMode] = React.useState<"WORKED" | "OFF">("WORKED");
  const [daysInput, setDaysInput] = React.useState("");
  const [monthDays, setMonthDays] = React.useState("30");
  const [salaryMonth, setSalaryMonth] = React.useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  });
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const activeMonthlySalary =
    fixedMonthlySalary ??
    employees.find(
      (e) =>
        e.id ===
        (initialTransaction?.employeeId ?? fixedEmployeeId ?? selectedEmployeeId)
    )?.baseSalary ??
    0;

  function applyDaysCalculation(
    nextDaysRaw: string,
    nextMode: "WORKED" | "OFF" = daysMode,
    nextMonthDaysRaw: string = monthDays
  ) {
    setDaysInput(nextDaysRaw);
    setDaysMode(nextMode);
    setMonthDays(nextMonthDaysRaw);

    const totalDays = Math.max(1, Number(nextMonthDaysRaw || 30));
    const d = Number(nextDaysRaw);
    if (!nextDaysRaw || !Number.isFinite(d) || d < 0 || activeMonthlySalary <= 0) {
      return;
    }

    const clamped = Math.min(totalDays, d);
    const unpaidDays = nextMode === "WORKED" ? totalDays - clamped : clamped;
    const workedDays = totalDays - unpaidDays;
    const deduction = Number(
      ((activeMonthlySalary / totalDays) * unpaidDays).toFixed(2)
    );

    if (deduction > 0) {
      setAmount(deduction.toFixed(2));
      setNotes(
        `${workedDays}/${totalDays} days counted (${unpaidDays} days unpaid)`
      );
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  const isMonthlySalaryEntry =
    transactionType === "ADDITION" && reasonChoice === "Monthly Salary";

  function formatMonthLabel(ym: string): string {
    const [yStr, mStr] = ym.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    if (!y || !m) return ym;
    const d = new Date(Date.UTC(y, m - 1, 1));
    return d.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }

  const targetEmployeeId =
    initialTransaction?.employeeId ?? fixedEmployeeId ?? selectedEmployeeId;
  const resolvedReason =
    reasonChoice === "Other"
      ? customReason.trim()
      : isMonthlySalaryEntry
        ? `${formatMonthLabel(salaryMonth)} Monthly Salary`
        : reasonChoice;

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
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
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
                  const nextReason = REASONS_BY_TYPE[next][0];
                  setTransactionType(next);
                  setReasonChoice(nextReason);
                  setCustomReason("");
                  if (
                    next === "ADDITION" &&
                    nextReason === "Monthly Salary" &&
                    activeMonthlySalary > 0 &&
                    !isEdit
                  ) {
                    setAmount(activeMonthlySalary.toFixed(2));
                  }
                }}
              >
                <option value="ADDITION">Add Monthly Salary / Bonus (+)</option>
                <option value="DEDUCTION">Salary Deduction (-)</option>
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

            {isMonthlySalaryEntry && (
              <div className="rounded-xl border border-[#D4C3BB] bg-[#FAF2EE]/70 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="bs-salary-month"
                    className="text-xs font-semibold text-[#543825]"
                  >
                    Which Month&apos;s Salary? *
                  </Label>
                  {activeMonthlySalary > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-[#543825]">
                      Basic: AED {activeMonthlySalary.toFixed(2)}
                    </span>
                  )}
                </div>
                <Input
                  id="bs-salary-month"
                  type="month"
                  required
                  value={salaryMonth}
                  onChange={(e) => setSalaryMonth(e.target.value)}
                  className="h-10 bg-white"
                />
                <p className="text-[11px] text-muted-foreground">
                  Will be added as:{" "}
                  <strong className="text-foreground">
                    {formatMonthLabel(salaryMonth)} Monthly Salary
                  </strong>
                </p>
              </div>
            )}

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

            {transactionType === "DEDUCTION" && activeMonthlySalary > 0 && (
              <div className="rounded-xl border border-border bg-secondary/40 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Calculator className="size-3.5 text-brand-gold-deep" />
                    <span>Days / Vacation Calculator</span>
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Salary: AED {activeMonthlySalary.toFixed(2)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Select
                    aria-label="Days calculation mode"
                    value={daysMode}
                    onChange={(e) =>
                      applyDaysCalculation(
                        daysInput,
                        e.target.value as "WORKED" | "OFF",
                        monthDays
                      )
                    }
                  >
                    <option value="WORKED">Days Worked</option>
                    <option value="OFF">Days Off</option>
                  </Select>
                  <Input
                    type="number"
                    min="0"
                    max={monthDays}
                    step="0.5"
                    placeholder={daysMode === "WORKED" ? "e.g. 15" : "e.g. 15"}
                    value={daysInput}
                    onChange={(e) =>
                      applyDaysCalculation(e.target.value, daysMode, monthDays)
                    }
                  />
                  <Select
                    aria-label="Days in month"
                    value={monthDays}
                    onChange={(e) =>
                      applyDaysCalculation(daysInput, daysMode, e.target.value)
                    }
                  >
                    <option value="30">/ 30 days</option>
                    <option value="31">/ 31 days</option>
                    <option value="28">/ 28 days</option>
                    <option value="29">/ 29 days</option>
                  </Select>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Example: came from vacation on the 15th → enter{" "}
                  <strong>15</strong> Days Worked to count only 15 days (auto-deducts
                  the remaining days).
                </p>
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
