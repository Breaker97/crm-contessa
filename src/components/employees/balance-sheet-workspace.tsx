"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Edit3,
  FileSpreadsheet,
  MinusCircle,
  Plus,
  Printer,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  downloadBalanceSheetExcel,
  downloadBalanceSheetPdf,
} from "@/lib/export-balance-sheet";
import {
  formatAED,
  formatDubaiDate,
  formatDubaiMonthYear,
  getSalaryRollbackStatus,
} from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { PageHeader } from "@/components/crm/page-header";
import { StatCard } from "@/components/crm/stat-card";
import { StatusBadge } from "@/components/crm/status-badge";
import { SalaryTransactionSheet } from "@/components/employees/salary-transaction-sheet";

export interface BalanceSheetEmployeeSummary {
  id: string;
  employeeCode: string | null;
  fullName: string;
  jobDesignation: string;
  employmentStatus: string;
  baseSalary: number;
  previousBalance: number;
  totalDeductions: number;
  totalAdditions: number;
  totalPayments: number;
  netBalance: number;
  transactionsCount: number;
}

export interface BalanceSheetTransactionItem {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string | null;
  jobDesignation: string;
  employmentStatus: string;
  transactionType: string;
  reason: string;
  amount: number;
  transactionDate: string;
  notes: string | null;
  createdAt: string;
}

interface BalanceSheetTotals {
  baseSalary: number;
  previousBalance: number;
  totalDeductions: number;
  totalAdditions: number;
  totalPayments: number;
  netBalance: number;
}

interface BalanceSheetWorkspaceProps {
  initialSummaries: BalanceSheetEmployeeSummary[];
  initialTransactions: BalanceSheetTransactionItem[];
  initialTotals: BalanceSheetTotals;
}

export function BalanceSheetWorkspace({
  initialSummaries,
  initialTransactions,
  initialTotals,
}: BalanceSheetWorkspaceProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [summaries, setSummaries] = React.useState(initialSummaries);
  const [transactions, setTransactions] = React.useState(initialTransactions);
  const [totals, setTotals] = React.useState(initialTotals);

  const [search, setSearch] = React.useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState("ALL");
  const [selectedType, setSelectedType] = React.useState("ALL");

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [sheetEmployeeId, setSheetEmployeeId] = React.useState<
    string | undefined
  >(undefined);
  const [sheetEmployeeName, setSheetEmployeeName] = React.useState<
    string | undefined
  >(undefined);
  const [editTarget, setEditTarget] =
    React.useState<BalanceSheetTransactionItem | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<BalanceSheetTransactionItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const refreshData = React.useCallback(
    async (opts?: { q?: string; empId?: string; txType?: string }) => {
      const q = opts?.q ?? search;
      const empId = opts?.empId ?? selectedEmployeeId;
      const txType = opts?.txType ?? selectedType;

      const sp = new URLSearchParams();
      if (q) sp.set("search", q);
      if (empId && empId !== "ALL") sp.set("employeeId", empId);
      if (txType && txType !== "ALL") sp.set("transactionType", txType);

      const res = await fetch(`/api/employees/balance-sheet?${sp.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSummaries(data.employeeSummaries);
        setTransactions(data.transactions);
        setTotals(data.totals);
      }
    },
    [search, selectedEmployeeId, selectedType]
  );

  React.useEffect(() => {
    const t = setTimeout(() => {
      refreshData();
    }, 220);
    return () => clearTimeout(t);
  }, [search, selectedEmployeeId, selectedType, refreshData]);

  async function handleDeleteTx() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/employees/${deleteTarget.employeeId}/balance-sheet/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Delete Failed",
          description: "Unable to delete balance sheet entry.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Entry Removed",
        description: "Balance sheet recalculated.",
      });
      setDeleteTarget(null);
      await refreshData();
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  function openEntryForEmployee(emp?: BalanceSheetEmployeeSummary) {
    setEditTarget(null);
    if (emp) {
      setSheetEmployeeId(emp.id);
      setSheetEmployeeName(emp.fullName);
    } else {
      setSheetEmployeeId(undefined);
      setSheetEmployeeName(undefined);
    }
    setSheetOpen(true);
  }

  return (
    <div className="space-y-5">
      <div>
        <Button asChild variant="outline" size="sm" className="mb-3">
          <Link href="/employees">
            <ArrowLeft className="size-3.5" />
            <span>Back to Employees</span>
          </Link>
        </Button>
        <PageHeader
          title="Salary Balance Sheet"
          description="Manage salary deductions (absent, advance, etc.), previous balance funds, and net payable per employee."
          actions={
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  downloadBalanceSheetExcel({
                    filename: `contessa-balance-sheet-${new Date().toISOString().slice(0, 7)}.csv`,
                    monthLabel: formatDubaiMonthYear(),
                    summaries,
                    transactions,
                  })
                }
                className="h-10 w-full justify-center text-xs sm:w-auto sm:text-sm"
              >
                <FileSpreadsheet className="size-4 shrink-0" />
                <span>Excel</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  downloadBalanceSheetPdf({
                    title: "Salary Balance Sheet",
                    monthLabel: formatDubaiMonthYear(),
                    summaries,
                    transactions,
                  })
                }
                className="h-10 w-full justify-center text-xs sm:w-auto sm:text-sm"
              >
                <Printer className="size-4 shrink-0" />
                <span>PDF</span>
              </Button>
              <Button
                type="button"
                onClick={() => openEntryForEmployee()}
                className="col-span-2 h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:col-span-1 sm:w-auto sm:text-sm"
              >
                <Plus className="size-4 shrink-0" />
                <span>Record Deduction / Entry</span>
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard
          title="Net Payable Balance"
          value={formatAED(totals.netBalance)}
          icon={Wallet}
          accent
        />
        <StatCard
          title="Active Base Salaries"
          value={formatAED(totals.baseSalary)}
          icon={Wallet}
        />
        <StatCard
          title="Previous Salary Balance"
          value={formatAED(totals.previousBalance)}
          icon={Wallet}
        />
        <StatCard
          title="Total Deductions"
          value={formatAED(totals.totalDeductions)}
          icon={MinusCircle}
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee name or code..."
            className="pl-9"
          />
        </div>
        <Select
          value={selectedEmployeeId}
          onChange={(e) => setSelectedEmployeeId(e.target.value)}
          wrapperClassName="w-full sm:w-52"
        >
          <option value="ALL">All Employees</option>
          {initialSummaries.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.fullName}
            </option>
          ))}
        </Select>
        <Select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          wrapperClassName="w-full sm:w-44"
        >
          <option value="ALL">All Entry Types</option>
          <option value="DEDUCTION">Deductions (-)</option>
          <option value="ADDITION">Additions (+)</option>
          <option value="PAYMENT">Payments (-)</option>
        </Select>
      </div>

      {/* Per-Employee Balance Sheet Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Employee Balance Summary · {formatDubaiMonthYear()} ({summaries.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {summaries.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              No employees match your filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Employee</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 px-3 text-right font-medium">
                      {formatDubaiMonthYear()} Salary
                    </th>
                    <th className="py-2 px-3 text-right font-medium">
                      Prev. Balance
                    </th>
                    <th className="py-2 px-3 text-right font-medium">
                      Additions
                    </th>
                    <th className="py-2 px-3 text-right font-medium">
                      Deductions
                    </th>
                    <th className="py-2 px-3 text-right font-medium">Paid</th>
                    <th className="py-2 px-3 text-right font-medium">
                      Net Balance
                    </th>
                    <th className="py-2 pl-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {summaries.map((row) => (
                    <tr key={row.id} className="hover:bg-secondary/30">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/employees/${row.id}`}
                          className="font-medium hover:underline"
                        >
                          {row.fullName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {row.jobDesignation}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          status={
                            row.employmentStatus === "ACTIVE"
                              ? "active"
                              : "pending"
                          }
                          label={row.employmentStatus}
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatAED(row.baseSalary)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatAED(row.previousBalance)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                        +{formatAED(row.totalAdditions)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-rose-700">
                        -{formatAED(row.totalDeductions)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                        -{formatAED(row.totalPayments)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        {formatAED(row.netBalance)}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openEntryForEmployee(row)}
                        >
                          Deduct / Adjust
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transaction Ledger */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Deductions &amp; Balance Ledger ({transactions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              No salary deductions or balance entries recorded yet.
            </p>
          ) : (
            transactions.map((tx) => {
              const rollback = getSalaryRollbackStatus(tx.createdAt);
              return (
                <div
                  key={tx.id}
                  className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/20 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/employees/${tx.employeeId}`}
                        className="text-sm font-semibold hover:underline"
                      >
                        {tx.employeeName}
                      </Link>
                      <Badge
                        variant={
                          tx.transactionType === "DEDUCTION"
                            ? "danger"
                            : tx.transactionType === "ADDITION"
                              ? "success"
                              : "outline"
                        }
                      >
                        {tx.transactionType}
                      </Badge>
                      <span className="text-xs font-medium text-foreground">
                        {tx.reason}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          rollback.canModify
                            ? "border-amber-300 bg-amber-50 text-amber-800"
                            : "border-border bg-secondary text-muted-foreground"
                        }`}
                      >
                        {rollback.canModify
                          ? `Rollback: ${rollback.hoursRemaining}h left`
                          : "Locked (>2d)"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDubaiDate(tx.transactionDate)}
                      {tx.notes ? ` · ${tx.notes}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <span
                      className={`font-mono text-sm font-semibold mr-1 ${
                        tx.transactionType === "ADDITION"
                          ? "text-emerald-700"
                          : tx.transactionType === "DEDUCTION"
                            ? "text-rose-700"
                            : "text-foreground"
                      }`}
                    >
                      {tx.transactionType === "ADDITION" ? "+" : "-"}
                      {formatAED(tx.amount)}
                    </span>
                    {rollback.canModify && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          title="Edit within 2-day window"
                          onClick={() => {
                            setEditTarget(tx);
                            setSheetEmployeeId(tx.employeeId);
                            setSheetEmployeeName(tx.employeeName);
                            setSheetOpen(true);
                          }}
                        >
                          <Edit3 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          title="Rollback / delete within 2-day window"
                          className="text-destructive hover:bg-rose-50"
                          onClick={() => setDeleteTarget(tx)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <SalaryTransactionSheet
        key={editTarget?.id ?? sheetEmployeeId ?? "new-bs-tx"}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        fixedEmployeeId={sheetEmployeeId}
        fixedEmployeeName={sheetEmployeeName}
        initialTransaction={editTarget}
        employees={initialSummaries.map((e) => ({
          id: e.id,
          fullName: e.fullName,
          employeeCode: e.employeeCode,
          baseSalary: e.baseSalary,
        }))}
        onSuccess={() => {
          refreshData();
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        title="Remove Balance Sheet Entry?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.reason}" (${formatAED(deleteTarget.amount)}) for ${deleteTarget.employeeName}?`
            : ""
        }
        confirmLabel="Remove Entry"
        destructive
        loading={deleting}
        onConfirm={handleDeleteTx}
      />
    </div>
  );
}
