"use client";

import * as React from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { cn, formatAED } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface BulkPayrollEmployee {
  id: string;
  employeeCode: string | null;
  fullName: string;
  jobDesignation: string;
  employmentStatus: string;
  totalMonthlySalary: number;
  photoUrl?: string | null;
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

function shiftYearMonth(ym: string, deltaMonths: number): string {
  const [yStr, mStr] = ym.split("-");
  const date = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + deltaMonths, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthParts(ym: string): { month: string; year: string; full: string } {
  const [yStr, mStr] = ym.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return { month: ym, year: "", full: ym };
  const date = new Date(Date.UTC(y, m - 1, 1));
  const month = date.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const year = String(y);
  return { month, year, full: `${month} ${year}` };
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function BulkPayrollDialog({
  open,
  onOpenChange,
  employees,
  onSuccess,
}: BulkPayrollDialogProps) {
  const { toast } = useToast();
  const currentYm = React.useMemo(() => getCurrentYearMonth(), []);
  const previousYm = React.useMemo(() => shiftYearMonth(currentYm, -1), [currentYm]);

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
  const [month, setMonth] = React.useState(currentYm);
  const [selectedIds, setSelectedIds] = React.useState<string[]>(() =>
    eligible.map((e) => e.id)
  );
  const [filterQuery, setFilterQuery] = React.useState("");
  const [showMemo, setShowMemo] = React.useState(false);
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setSelectedIds(eligible.map((e) => e.id));
      setFilterQuery("");
      setShowMemo(false);
      setNotes("");
    }
  }

  const filteredEligible = React.useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return eligible;
    return eligible.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        (e.employeeCode ?? "").toLowerCase().includes(q) ||
        e.jobDesignation.toLowerCase().includes(q)
    );
  }, [eligible, filterQuery]);

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const allSelected =
    eligible.length > 0 && selectedIds.length === eligible.length;

  function toggleAll() {
    setSelectedIds(allSelected ? [] : eligible.map((e) => e.id));
  }

  const selectedTotal = eligible
    .filter((e) => selectedIds.includes(e.id))
    .reduce((sum, e) => sum + e.totalMonthlySalary, 0);

  const monthParts = formatMonthParts(month);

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
        title: `${data.monthLabel ?? monthParts.full} Payroll Complete`,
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
      <DialogContent className="flex w-[calc(100%-1.5rem)] max-w-[520px] max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-2xl border-[#E0D4CC] bg-[#FCF9F7] p-0 shadow-2xl">
        {/* Top Atelier Header */}
        <DialogHeader className="px-6 pt-6 pb-4 pr-16">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9A7A52]">
            Payroll Run
          </p>
          <DialogTitle className="mt-1 flex items-center gap-2 text-[22px] font-semibold tracking-tight text-[#2C1E15]">
            Run Monthly Payroll
          </DialogTitle>
          <p className="mt-1 text-xs leading-relaxed text-[#7A6A5F]">
            Select staff to post salary entries. Anyone already posted for this
            month is skipped automatically.
          </p>
        </DialogHeader>

        {/* Editorial Month Stepper */}
        <div className="mx-6 mb-4 flex items-center justify-between gap-2 rounded-xl border border-[#E5D9D1] bg-white px-2 py-2">
          <button
            type="button"
            onClick={() => setMonth((m) => shiftYearMonth(m, -1))}
            aria-label="Previous month"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[#543825] transition-colors hover:bg-[#FAF2EE] active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>

          <div className="flex flex-col items-center text-center">
            <span className="text-base font-semibold tracking-tight text-[#2C1E15]">
              {monthParts.month}{" "}
              <span className="font-normal text-[#8E7D72]">
                {monthParts.year}
              </span>
            </span>
            <div className="mt-0.5 flex items-center gap-2 text-[10px]">
              <button
                type="button"
                onClick={() => setMonth(previousYm)}
                className={cn(
                  "font-medium transition-colors cursor-pointer",
                  month === previousYm
                    ? "text-[#9A7A52] underline underline-offset-2"
                    : "text-[#8E7D72] hover:text-[#2C1E15]"
                )}
              >
                Last Month
              </button>
              <span className="text-[#D8CBBF]">·</span>
              <button
                type="button"
                onClick={() => setMonth(currentYm)}
                className={cn(
                  "font-medium transition-colors cursor-pointer",
                  month === currentYm
                    ? "text-[#9A7A52] underline underline-offset-2"
                    : "text-[#8E7D72] hover:text-[#2C1E15]"
                )}
              >
                This Month
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMonth((m) => shiftYearMonth(m, 1))}
            aria-label="Next month"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[#543825] transition-colors hover:bg-[#FAF2EE] active:scale-95 cursor-pointer"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        {/* Roster Toolbar */}
        <div className="flex items-center justify-between gap-3 border-y border-[#E5D9D1] bg-[#F6EFEA]/70 px-6 py-2.5">
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-2.5 text-xs font-medium text-[#2C1E15] cursor-pointer"
          >
            <span
              className={cn(
                "flex size-4 items-center justify-center rounded-[5px] border transition-colors",
                allSelected
                  ? "border-[#2C1E15] bg-[#2C1E15] text-white"
                  : selectedIds.length > 0
                    ? "border-[#9A7A52] bg-[#9A7A52]/15 text-[#9A7A52]"
                    : "border-[#CBBDB3] bg-white"
              )}
            >
              {allSelected ? (
                <Check className="size-3 stroke-[3]" />
              ) : selectedIds.length > 0 ? (
                <span className="h-0.5 w-2 rounded-full bg-[#9A7A52]" />
              ) : null}
            </span>
            <span>
              {selectedIds.length} of {eligible.length} selected
            </span>
          </button>

          {eligible.length > 5 && (
            <div className="relative w-36 sm:w-44">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3 -translate-y-1/2 text-[#9A8A7E]" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Filter staff..."
                className="h-7 w-full rounded-md border border-[#E0D4CC] bg-white pl-7 pr-2 text-[11px] text-[#2C1E15] placeholder:text-[#A4958A] focus:border-[#9A7A52] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Hairline Ledger Roster */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-white">
          {eligible.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-[#7A6A5F]">
              No active employees with a saved monthly salary were found.
            </div>
          ) : filteredEligible.length === 0 ? (
            <div className="px-6 py-8 text-center text-xs text-[#7A6A5F]">
              No employees match &ldquo;{filterQuery}&rdquo;.
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE7E1]">
              {filteredEligible.map((emp) => {
                const checked = selectedIds.includes(emp.id);
                return (
                  <li key={emp.id}>
                    <button
                      type="button"
                      onClick={() => toggleOne(emp.id)}
                      className={cn(
                        "group flex w-full items-center justify-between gap-3 px-6 py-3 text-left transition-colors cursor-pointer",
                        checked
                          ? "bg-white hover:bg-[#FCF8F5]"
                          : "bg-[#FAF7F5]/60 opacity-60 hover:opacity-90"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-all duration-150",
                            checked
                              ? "border-[#2C1E15] bg-[#2C1E15] text-white"
                              : "border-[#CBBDB3] bg-white group-hover:border-[#8E7D72]"
                          )}
                        >
                          {checked && <Check className="size-3 stroke-[3]" />}
                        </span>

                        {emp.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={emp.photoUrl}
                            alt={emp.fullName}
                            className="size-8 shrink-0 rounded-full object-cover object-top border border-[#E5D9D1]"
                          />
                        ) : (
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#E5D9D1] bg-[#F5EBE4] text-[10px] font-semibold text-[#543825]">
                            {getInitials(emp.fullName) || "EM"}
                          </span>
                        )}

                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold uppercase tracking-[0.01em] text-[#2C1E15]">
                            {emp.fullName}
                          </p>
                          <p className="truncate text-[10px] uppercase tracking-[0.04em] text-[#8E7D72]">
                            {emp.employeeCode ? `${emp.employeeCode} · ` : ""}
                            {emp.jobDesignation}
                          </p>
                        </div>
                      </div>

                      <span
                        className={cn(
                          "shrink-0 font-mono text-[13px] font-semibold tabular-nums transition-colors",
                          checked ? "text-[#2C1E15]" : "text-[#9A8A7E]"
                        )}
                      >
                        {formatAED(emp.totalMonthlySalary)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Optional Memo Row */}
        <div className="border-t border-[#E5D9D1] bg-[#FCF9F7] px-6 py-2.5">
          {showMemo ? (
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={`Add optional memo for ${monthParts.full}...`}
              autoFocus
              className="h-8 border-[#DFD2C8] bg-white text-xs focus-visible:ring-[#9A7A52]/30"
            />
          ) : (
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setShowMemo(true)}
                className="inline-flex items-center gap-1 font-medium text-[#7A6A5F] transition-colors hover:text-[#2C1E15] cursor-pointer"
              >
                <Plus className="size-3" />
                <span>Add memo</span>
              </button>
              <span className="truncate text-[#9A8A7E]">
                Entry: {monthParts.full} Monthly Salary
              </span>
            </div>
          )}
        </div>

        {/* Espresso Settlement Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#2C1E15] px-6 py-4 text-white">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D8B888]">
              Payroll Total · {selectedIds.length} Staff
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold tracking-tight tabular-nums text-white">
              {formatAED(selectedTotal)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
              className="h-10 rounded-lg px-3.5 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRunPayroll}
              disabled={submitting || selectedIds.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#D8B888] px-4 text-xs font-semibold text-[#2C1E15] shadow-sm transition-all duration-150 hover:bg-[#E4C99E] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Wallet className="size-3.5" />
              )}
              <span>{submitting ? "Posting..." : "Post Payroll"}</span>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
