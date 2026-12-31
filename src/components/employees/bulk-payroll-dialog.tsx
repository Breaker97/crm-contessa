"use client";

import * as React from "react";
import { CheckSquare, Loader2, Square, Wallet } from "lucide-react";
import { formatAED } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

interface BulkPayrollEmployee {
  id: string;
  employeeCode: string | null;
  fullName: string;
  jobDesignation: string;
  employmentStatus: string;
  totalMonthlySalary: number;
}

interface BulkPayrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: BulkPayrollEmployee[];
  onSuccess: () => void;
}

function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(ym: string): string {
  const [yStr, mStr] = ym.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return ym;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function BulkPayrollDialog({
  open,
  onOpenChange,
  employees,
  onSuccess,
}: BulkPayrollDialogProps) {
  const { toast } = useToast();
  const eligible = React.useMemo(
    () =>
      employees.filter(
        (e) =>
          e.employmentStatus !== "RESIGNED" &&
          e.employmentStatus !== "TERMINATED" &&
          e.totalMonthlySalary > 0
      ),
    [employees]
  );

  const [prevOpen, setPrevOpen] = React.useState(open);
  const [month, setMonth] = React.useState(getCurrentYearMonth);
  const [selectedIds, setSelectedIds] = React.useState<string[]>(() =>
    eligible.map((e) => e.id)
  );
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setSelectedIds(eligible.map((e) => e.id));
      setNotes("");
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function selectAll() {
    setSelectedIds(eligible.map((e) => e.id));
  }

  function clearAll() {
    setSelectedIds([]);
  }

  const selectedTotal = eligible
    .filter((e) => selectedIds.includes(e.id))
    .reduce((sum, e) => sum + e.totalMonthlySalary, 0);

  async function handleRunPayroll() {
    if (selectedIds.length === 0) {
      toast({
        tone: "error",
        title: "No Employees Selected",
        description: "Select at least one employee to run payroll.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/employees/bulk-payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          employeeIds: selectedIds,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Payroll Failed",
          description: data.error ?? "Unable to run bulk payroll.",
        });
        return;
      }

      const parts = [
        `${data.createdCount ?? 0} posted (${formatAED(data.totalPostedAmount ?? 0)})`,
      ];
      if (data.skippedExisting > 0) {
        parts.push(`${data.skippedExisting} already added`);
      }
      if (data.skippedInactiveOrZero > 0) {
        parts.push(`${data.skippedInactiveOrZero} skipped`);
      }

      toast({
        tone: "success",
        title: `${data.monthLabel ?? formatMonthLabel(month)} Payroll Complete`,
        description: parts.join(" · "),
      });
      onOpenChange(false);
      onSuccess();
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Could not reach payroll endpoint.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1.5rem)] max-w-lg max-h-[90dvh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="border-b border-border pb-3 pr-12">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Wallet className="size-4 text-[#543825]" />
            <span>Run Bulk Monthly Payroll</span>
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Choose the month and check which employees to post salary for. Duplicates are skipped automatically.
          </p>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="bulk-month" className="text-xs font-semibold">
              Salary Month *
            </Label>
            <Input
              id="bulk-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-10 bg-white"
            />
            <p className="text-[11px] text-muted-foreground">
              Entry label:{" "}
              <strong className="text-foreground">
                {formatMonthLabel(month)} Monthly Salary
              </strong>
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                Employees ({selectedIds.length}/{eligible.length})
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={selectAll}
                  className="font-semibold text-[#543825] hover:underline cursor-pointer"
                >
                  Select All
                </button>
                <span className="text-muted-foreground">·</span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="font-medium text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {eligible.length === 0 ? (
              <p className="rounded-xl border border-border bg-secondary/30 p-4 text-center text-xs text-muted-foreground">
                No active employees with a saved Basic Salary found.
              </p>
            ) : (
              <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-[#D4C3BB] bg-[#FAF2EE]/30 p-2">
                {eligible.map((emp) => {
                  const checked = selectedIds.includes(emp.id);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => toggleOne(emp.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                        checked
                          ? "border-[#543825]/50 bg-white shadow-2xs"
                          : "border-transparent bg-white/60 opacity-75 hover:opacity-100"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {checked ? (
                          <CheckSquare className="size-4 shrink-0 text-[#543825]" />
                        ) : (
                          <Square className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold uppercase text-foreground">
                            {emp.fullName}
                          </p>
                          <p className="truncate text-[10px] uppercase text-muted-foreground">
                            {emp.employeeCode ? `${emp.employeeCode} · ` : ""}
                            {emp.jobDesignation}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#543825]">
                        {formatAED(emp.totalMonthlySalary)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="bulk-notes" className="text-xs">
              Note (Optional)
            </Label>
            <Input
              id="bulk-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={`e.g. Payroll for ${formatMonthLabel(month)}`}
              className="h-9 bg-white text-xs"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#D4C3BB] bg-[#FAF2EE] px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-[#543825]">
              Total ({selectedIds.length} employee{selectedIds.length === 1 ? "" : "s"})
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-[#543825]">
              {formatAED(selectedTotal)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
            className="flex-1 sm:flex-none"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleRunPayroll}
            disabled={submitting || selectedIds.length === 0}
            className="flex-1 bg-[#543825] text-white hover:bg-[#6E4F3A] sm:flex-none"
          >
            {submitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Wallet className="size-4" />
            )}
            <span>{submitting ? "Posting..." : "Post Monthly Salary"}</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
