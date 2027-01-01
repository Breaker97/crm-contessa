"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FileSpreadsheet,
  Plus,
  Printer,
  RefreshCw,
  Shield,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  formatAED,
  formatDubaiDate,
  formatDubaiMonthYear,
  formatEmiratesId,
  formatUaePhone,
  getDaysUntilDate,
  getSalaryRollbackStatus,
} from "@/lib/utils";
import { NationalityDisplay } from "@/components/employees/nationality-badge";
import {
  downloadBalanceSheetExcel,
  downloadBalanceSheetPdf,
} from "@/lib/export-balance-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { StatusBadge } from "@/components/crm/status-badge";
import { EmployeeFormSheet } from "@/components/employees/employee-form-sheet";
import { EmployeeDocumentSheet } from "@/components/employees/employee-document-sheet";
import { SalaryTransactionSheet } from "@/components/employees/salary-transaction-sheet";
import { MobilePdfPreview } from "@/components/employees/mobile-pdf-preview";

export interface EmployeeSalaryTxItem {
  id: string;
  employeeId: string;
  transactionType: string;
  reason: string;
  amount: number;
  transactionDate: string;
  notes: string | null;
  createdAt: string;
}

export interface EmployeeBalanceSummary {
  baseSalary: number;
  previousBalance: number;
  totalDeductions: number;
  totalAdditions: number;
  totalPayments: number;
  netBalance: number;
}

export interface EmployeeDocItem {
  id: string;
  documentType: string;
  title: string;
  documentNumber: string | null;
  fileName: string;
  mimeType: string;
  fileSize: number;
  issuedAt: string | null;
  expiresAt: string | null;
  expiryStatus: "valid" | "expiring" | "expired" | "none";
  isCurrent: boolean;
  notes: string | null;
  previewUrl: string | null;
  downloadUrl: string | null;
  createdAt: string;
}

export interface EmployeeProfileData {
  id: string;
  employeeCode: string | null;
  photoUrl: string | null;
  fullName: string;
  passportNumber: string;
  nationality: string;
  dateOfBirth: string | null;
  mobileNumber: string;
  emergencyContact: string | null;
  joiningDate: string;
  jobDesignation: string;
  department: string;
  employmentStatus: string;
  basicSalary: number;
  allowances: number;
  totalMonthlySalary: number;
  previousSalaryBalance: number;
  bankName: string | null;
  iban: string | null;
  documents: EmployeeDocItem[];
  salaryTransactions: EmployeeSalaryTxItem[];
  balanceSummary: EmployeeBalanceSummary;
}

export function EmployeeDetailView({
  employee,
}: {
  employee: EmployeeProfileData;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [editOpen, setEditOpen] = React.useState(false);
  const [docOpen, setDocOpen] = React.useState(false);
  const [replaceTarget, setReplaceTarget] = React.useState<{
    id: string;
    documentType: string;
    title: string;
    documentNumber: string | null;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<EmployeeDocItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [balanceSheetOpen, setBalanceSheetOpen] = React.useState(false);
  const [salarySheetOpen, setSalarySheetOpen] = React.useState(false);
  const [editTxTarget, setEditTxTarget] =
    React.useState<EmployeeSalaryTxItem | null>(null);
  const [deleteTxTarget, setDeleteTxTarget] =
    React.useState<EmployeeSalaryTxItem | null>(null);
  const [deletingTx, setDeletingTx] = React.useState(false);
  const [previewDoc, setPreviewDoc] = React.useState<EmployeeDocItem | null>(
    null
  );
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const currentDocs = employee.documents.filter((d) => d.isCurrent);
  const historicalDocs = employee.documents.filter((d) => !d.isCurrent);
  const currentEmiratesId = currentDocs.find(
    (d) => d.documentType === "EMIRATES_ID" && d.documentNumber
  );
  const formattedEmiratesId = currentEmiratesId?.documentNumber
    ? formatEmiratesId(currentEmiratesId.documentNumber)
    : null;
  const expiringIdOrVisa = currentDocs.filter(
    (d) =>
      (d.documentType === "VISA" || d.documentType === "EMIRATES_ID") &&
      (d.expiryStatus === "expiring" || d.expiryStatus === "expired") &&
      d.expiresAt
  );

  const statementRows = React.useMemo(() => {
    type StatementRow = {
      id: string;
      dateLabel: string;
      title: string;
      subtext: string;
      badge?: { label: string; tone: "neutral" | "gold" | "success" | "danger" | "warning" };
      rollbackLabel?: string;
      canModify?: boolean;
      debit: number;
      credit: number;
      balance: number;
      tx?: EmployeeSalaryTxItem;
    };

    const rows: StatementRow[] = [];
    let running = 0;

    if (employee.balanceSummary.previousBalance > 0) {
      running += employee.balanceSummary.previousBalance;
      rows.push({
        id: "opening-prev-bal",
        dateLabel: "Opening",
        title: "Previous Salary Balance Fund",
        subtext: "Unpaid balance carried forward",
        badge: { label: "Brought Forward", tone: "warning" },
        debit: 0,
        credit: employee.balanceSummary.previousBalance,
        balance: running,
      });
    }

    const chronological = [...employee.salaryTransactions].sort(
      (a, b) =>
        new Date(a.transactionDate).getTime() -
          new Date(b.transactionDate).getTime() ||
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    for (const tx of chronological) {
      const isAdd = tx.transactionType === "ADDITION";
      const isDed = tx.transactionType === "DEDUCTION";
      const rollback = getSalaryRollbackStatus(tx.createdAt);
      const debit = isAdd ? 0 : tx.amount;
      const credit = isAdd ? tx.amount : 0;
      running = running + credit - debit;

      rows.push({
        id: tx.id,
        dateLabel: formatDubaiDate(tx.transactionDate),
        title: tx.reason,
        subtext: tx.notes ?? "",
        badge: {
          label: tx.transactionType,
          tone: isDed ? "danger" : isAdd ? "success" : "neutral",
        },
        rollbackLabel: rollback.canModify
          ? `${rollback.hoursRemaining}h left`
          : undefined,
        canModify: rollback.canModify,
        debit,
        credit,
        balance: running,
        tx,
      });
    }

    return rows;
  }, [employee]);

  async function handleDeleteDoc() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/employees/${employee.id}/documents/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        toast({
          tone: "error",
          title: "Delete Failed",
          description: data.error ?? "Unable to delete document.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Document Deleted",
        description: "Removed from Private Secure Vault.",
      });
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  async function handleDeleteSalaryTx() {
    if (!deleteTxTarget) return;
    setDeletingTx(true);
    try {
      const res = await fetch(
        `/api/employees/${employee.id}/balance-sheet/${deleteTxTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Delete Failed",
          description: "Unable to delete salary entry.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Entry Removed",
        description: "Balance sheet updated.",
      });
      setDeleteTxTarget(null);
      router.refresh();
    } finally {
      setDeletingTx(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/employees">
            <ArrowLeft className="size-3.5" />
            <span>Back to Employees</span>
          </Link>
        </Button>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setEditOpen(true)}
          >
            <Edit3 className="size-4" />
            <span>Edit Profile</span>
          </Button>
          <Button
            type="button"
            onClick={() => {
              setReplaceTarget(null);
              setDocOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>Upload Document</span>
          </Button>
        </div>
      </div>

      {/* Employee Profile Header Card */}
      <Card className="border-border bg-card shadow-2xs">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center flex-1 min-w-0">
              {employee.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={employee.photoUrl}
                  alt={employee.fullName}
                  className="h-36 w-32 sm:h-40 sm:w-32 rounded-2xl object-cover object-top border border-[#D4C3BB] shadow-sm shrink-0"
                />
              ) : (
                <div className="flex h-36 w-32 sm:h-44 sm:w-36 items-center justify-center rounded-2xl bg-[#F3DBCE] text-3xl font-semibold text-[#53443A] border border-[#D4C3BB] shrink-0">
                  {employee.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}

              <div className="space-y-3 flex-1 min-w-0">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-semibold uppercase tracking-tight text-foreground">
                      {employee.fullName}
                    </h1>
                    {employee.employeeCode && (
                      <Badge variant="gold" className="font-mono">
                        {employee.employeeCode}
                      </Badge>
                    )}
                    <StatusBadge
                      status={
                        employee.employmentStatus === "ACTIVE"
                          ? "active"
                          : "pending"
                      }
                      label={employee.employmentStatus}
                    />
                    {expiringIdOrVisa.length > 0 && (
                      <div className="group/id-exp relative inline-flex">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-help ${
                            expiringIdOrVisa.some(
                              (d) => d.expiryStatus === "expired"
                            )
                              ? "border-rose-300 bg-rose-50 text-rose-700"
                              : "border-amber-300 bg-amber-50 text-amber-800"
                          }`}
                        >
                          <AlertTriangle className="size-3.5" />
                          <span>
                            {expiringIdOrVisa.some(
                              (d) => d.expiryStatus === "expired"
                            )
                              ? "ID / Visa Expired"
                              : "ID / Visa Expiring Soon"}
                          </span>
                        </span>
                        <div className="pointer-events-none invisible opacity-0 group-hover/id-exp:visible group-hover/id-exp:opacity-100 transition-opacity absolute left-0 top-full z-30 mt-2 w-64 rounded-xl border border-border bg-card p-3 text-xs shadow-xl">
                          <p className="font-semibold text-foreground mb-1.5">
                            Expiring within 2 Months
                          </p>
                          <div className="space-y-1">
                            {expiringIdOrVisa.map((doc) => {
                              const days = getDaysUntilDate(doc.expiresAt!);
                              return (
                                <div
                                  key={doc.id}
                                  className="flex items-center justify-between gap-2 text-[11px]"
                                >
                                  <span className="font-medium text-foreground">
                                    {doc.documentType === "EMIRATES_ID"
                                      ? "Emirates ID"
                                      : "UAE Visa"}
                                  </span>
                                  <span
                                    className={
                                      days < 0
                                        ? "font-mono font-semibold text-rose-700"
                                        : "font-mono font-semibold text-amber-800"
                                    }
                                  >
                                    {days < 0
                                      ? `Expired (${formatDubaiDate(doc.expiresAt!)})`
                                      : `${days}d left · ${formatDubaiDate(doc.expiresAt!)}`}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-0.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C3BB] bg-[#FAF2EE] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#543825] shadow-2xs">
                      <span className="size-1.5 rounded-full bg-[#b59260]" />
                      <span>{employee.jobDesignation}</span>
                    </span>
                  </div>
                </div>

                {/* Quick Info Strip filling the hero card cleanly */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 pt-1">
                  <div className="rounded-xl border border-border bg-[#FAF2EE]/60 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Mobile
                    </p>
                    <p className="font-mono text-xs font-semibold text-foreground truncate tabular-nums">
                      {formatUaePhone(employee.mobileNumber)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-[#FAF2EE]/60 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Passport #
                    </p>
                    <p className="font-mono text-xs font-semibold text-foreground truncate tabular-nums">
                      {employee.passportNumber}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-[#FAF2EE]/60 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Monthly Salary
                    </p>
                    <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatAED(employee.totalMonthlySalary)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-[#FAF2EE]/60 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Prev. Balance
                    </p>
                    <p
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        employee.previousSalaryBalance > 0
                          ? "text-[#B45309]"
                          : "text-foreground"
                      }`}
                    >
                      {formatAED(employee.previousSalaryBalance)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#D4C3BB] bg-[#F3DBCE]/45 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#53443A]">
                      Net Payable
                    </p>
                    <p className="font-mono text-xs font-bold text-[#543825] tabular-nums">
                      {formatAED(employee.balanceSummary.netBalance)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-[#FAF2EE]/60 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Documents
                    </p>
                    <p className="text-xs font-semibold text-foreground">
                      {currentDocs.length} uploaded
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Realistic UAE Emirates ID Card Preview */}
            {formattedEmiratesId && (
              <div className="relative w-full lg:w-[370px] shrink-0 overflow-hidden rounded-2xl border border-[#c8d4d8] bg-gradient-to-br from-[#eef6f8] via-[#fcfaf7] to-[#f4efe4] p-4 shadow-sm">
                {/* UAE Flag Color Accent Stripe */}
                <div className="pointer-events-none absolute inset-y-0 left-0 flex w-1.5 flex-col">
                  <span className="h-1/4 bg-[#FF0000]" />
                  <span className="h-1/4 bg-[#00732F]" />
                  <span className="h-1/4 bg-white" />
                  <span className="h-1/4 bg-[#111111]" />
                </div>

                {/* Subtle Guilloche Security Pattern */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.06]"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(135deg, #264349 0px, #264349 1px, transparent 1px, transparent 8px)",
                  }}
                />

                <div className="relative pl-2 space-y-2.5">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 border-b border-[#264349]/15 pb-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#18343B]">
                        United Arab Emirates
                      </p>
                      <p className="text-[8px] font-medium uppercase tracking-wider text-slate-500">
                        Federal Authority for Identity &amp; Citizenship
                      </p>
                      <p className="text-[9px] font-semibold uppercase tracking-wider text-[#9e7419] mt-0.5">
                        Resident Identity Card
                      </p>
                    </div>
                    {/* Metallic Gold EMV Chip */}
                    <div className="h-6 w-8 rounded-[5px] border border-amber-600/50 bg-gradient-to-br from-amber-100 via-amber-300 to-amber-500 p-0.5 shadow-2xs shrink-0">
                      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[1px]">
                        <span className="rounded-[1px] border border-amber-700/35" />
                        <span className="rounded-[1px] border border-amber-700/35" />
                        <span className="rounded-[1px] border border-amber-700/35" />
                        <span className="rounded-[1px] border border-amber-700/35" />
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex items-center gap-3">
                    {employee.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={employee.photoUrl}
                        alt={employee.fullName}
                        className="h-[76px] w-[62px] rounded-lg object-cover border border-[#264349]/20 bg-white shadow-2xs shrink-0"
                      />
                    ) : (
                      <div className="flex h-[76px] w-[62px] items-center justify-center rounded-lg bg-white/90 text-sm font-semibold text-[#53443A] border border-[#264349]/20 shrink-0">
                        {employee.fullName
                          .trim()
                          .split(/\s+/)
                          .map((w) => w[0] ?? "")
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div>
                        <p className="text-[8px] font-semibold uppercase tracking-wider text-slate-500">
                          ID Number
                        </p>
                        <p className="font-mono text-[13px] font-bold tracking-wider text-[#111827] tabular-nums">
                          {formattedEmiratesId}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
                        <div className="col-span-2 truncate">
                          <span className="text-[8px] uppercase tracking-wider text-slate-500 block">
                            Name
                          </span>
                          <span className="font-semibold text-[#1E1B19]">
                            {employee.fullName}
                          </span>
                        </div>
                        <div>
                          <span className="text-[8px] uppercase tracking-wider text-slate-500 block">
                            Nationality
                          </span>
                          <span className="font-medium text-slate-800">
                            {employee.nationality}
                          </span>
                        </div>
                        <div>
                          <span className="text-[8px] uppercase tracking-wider text-slate-500 block">
                            DOB
                          </span>
                          <span className="font-mono font-medium text-slate-800 tabular-nums">
                            {employee.dateOfBirth
                              ? formatDubaiDate(employee.dateOfBirth)
                              : "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer: Issuing Date & Expiry Date */}
                  <div className="flex items-center justify-between gap-2 border-t border-[#264349]/15 pt-2 text-[10px]">
                    <div>
                      <span className="text-[8px] font-semibold uppercase tracking-wider text-slate-500 block">
                        Issuing Date
                      </span>
                      <span className="font-mono font-semibold text-[#18343B] tabular-nums">
                        {currentEmiratesId?.issuedAt
                          ? formatDubaiDate(currentEmiratesId.issuedAt)
                          : "—"}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[8px] font-semibold uppercase tracking-wider text-slate-500 block">
                        Expiry Date
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                          currentEmiratesId?.expiryStatus === "expired"
                            ? "bg-[#FEF2F2] text-[#991B1B]"
                            : currentEmiratesId?.expiryStatus === "expiring"
                              ? "bg-[#FEF3C7] text-[#78350F]"
                              : "bg-[#DCFCE7] text-[#166534]"
                        }`}
                      >
                        {currentEmiratesId?.expiresAt
                          ? formatDubaiDate(currentEmiratesId.expiresAt)
                          : "—"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profile & Salary Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-[#D4C3BB]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base">Personal &amp; Contact</CardTitle>
            <span className="rounded-full bg-[#F5ECE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#50453E]">
              Verified
            </span>
          </CardHeader>
          <CardContent className="divide-y divide-border text-sm">
            <div className="flex justify-between py-2 first:pt-0">
              <span className="text-muted-foreground">Passport #</span>
              <span className="font-mono font-medium">
                {employee.passportNumber}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Emirates ID</span>
              <span className="font-mono font-medium tabular-nums">
                {formattedEmiratesId ?? "—"}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">EID Issue / Expiry</span>
              <span className="font-mono text-xs font-medium tabular-nums">
                {currentEmiratesId?.issuedAt
                  ? formatDubaiDate(currentEmiratesId.issuedAt)
                  : "—"}{" "}
                →{" "}
                {currentEmiratesId?.expiresAt
                  ? formatDubaiDate(currentEmiratesId.expiresAt)
                  : "—"}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Nationality</span>
              <span className="font-medium"><NationalityDisplay nationality={employee.nationality} /></span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Date of Birth</span>
              <span className="font-mono tabular-nums">
                {employee.dateOfBirth
                  ? formatDubaiDate(employee.dateOfBirth)
                  : "—"}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Mobile</span>
              <span className="font-mono tabular-nums">
                {formatUaePhone(employee.mobileNumber)}
              </span>
            </div>
            <div className="flex justify-between py-2 last:pb-0">
              <span className="text-muted-foreground">Emergency Contact</span>
              <span>{employee.emergencyContact ?? "Not provided"}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#D4C3BB]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#FAF2EE] text-[#543825]">
                <Wallet className="size-4" />
              </span>
              <span>Monthly Salary</span>
            </CardTitle>
            <span className="rounded-full border border-[#D4C3BB]/80 bg-[#FAF2EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#543825]">
              Monthly Cycle
            </span>
          </CardHeader>
          <CardContent className="space-y-3">
            {(() => {
              const isStopped =
                employee.employmentStatus === "RESIGNED" ||
                employee.employmentStatus === "TERMINATED";
              const {
                totalAdditions,
                totalDeductions,
                totalPayments,
                netBalance,
              } = employee.balanceSummary;
              const hasMovements =
                totalAdditions > 0 || totalDeductions > 0 || totalPayments > 0;

              return (
                <>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#D4C3BB]/80 bg-[#FCF9F7] px-3.5 py-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Monthly Salary
                      </p>
                      <p
                        className={
                          isStopped
                            ? "mt-1 font-mono text-base font-semibold text-muted-foreground tabular-nums"
                            : "mt-1 font-mono text-xl font-bold tracking-tight text-foreground tabular-nums"
                        }
                      >
                        {isStopped
                          ? "AED 0.00"
                          : formatAED(employee.totalMonthlySalary)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {isStopped
                          ? "Not counted (inactive)"
                          : employee.allowances > 0
                            ? `Basic ${formatAED(employee.basicSalary)} + Allow. ${formatAED(employee.allowances)}`
                            : "Fixed monthly rate"}
                      </p>
                    </div>

                    <div
                      className={
                        employee.previousSalaryBalance > 0
                          ? "rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3"
                          : "rounded-xl border border-[#D4C3BB]/80 bg-[#FCF9F7] px-3.5 py-3"
                      }
                    >
                      <p
                        className={
                          employee.previousSalaryBalance > 0
                            ? "text-[11px] font-semibold uppercase tracking-wide text-amber-800"
                            : "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                        }
                      >
                        Previous Balance
                      </p>
                      <p
                        className={
                          employee.previousSalaryBalance > 0
                            ? "mt-1 font-mono text-xl font-bold tracking-tight text-amber-700 tabular-nums"
                            : "mt-1 font-mono text-xl font-bold tracking-tight text-muted-foreground tabular-nums"
                        }
                      >
                        {formatAED(employee.previousSalaryBalance)}
                      </p>
                      <p
                        className={
                          employee.previousSalaryBalance > 0
                            ? "mt-0.5 text-[11px] font-medium text-amber-700/90"
                            : "mt-0.5 text-[11px] text-muted-foreground"
                        }
                      >
                        {employee.previousSalaryBalance > 0
                          ? "Pending from earlier"
                          : "No pending carry-forward"}
                      </p>
                    </div>
                  </div>

                  {hasMovements && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {totalAdditions > 0 && (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 font-mono tabular-nums">
                          + {formatAED(totalAdditions)} added
                        </span>
                      )}
                      {totalDeductions > 0 && (
                        <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 font-mono tabular-nums">
                          − {formatAED(totalDeductions)} deducted
                        </span>
                      )}
                      {totalPayments > 0 && (
                        <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 font-mono tabular-nums">
                          ✓ {formatAED(totalPayments)} paid
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#543825] px-4 py-3.5 text-white shadow-xs">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E8C9A3]">
                        Total Net Payable
                      </p>
                      <p className="text-xs text-white/80">
                        {formatDubaiMonthYear()}
                      </p>
                    </div>
                    <p className="font-mono text-2xl font-bold tracking-tight tabular-nums">
                      {formatAED(netBalance)}
                    </p>
                  </div>
                </>
              );
            })()}
          </CardContent>
        </Card>
      </div>

      {/* Salary Balance Sheet (Compact Card + Popup Modal) */}
      <Card className="border-[#D4C3BB]">
        <CardContent className="flex flex-col gap-3.5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#D4C3BB] bg-[#FAF2EE] text-[#543825]">
              <Wallet className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 sm:justify-start">
                <h2 className="text-[15px] sm:text-base font-semibold text-foreground truncate">
                  Salary Balance Sheet
                </h2>
                <Badge
                  variant="outline"
                  className="shrink-0 text-[10px] sm:text-[11px] font-medium whitespace-nowrap"
                >
                  {(employee.balanceSummary.previousBalance > 0 ? 1 : 0) +
                    employee.salaryTransactions.length}{" "}
                  entries
                </Badge>
              </div>
              <p className="text-[11px] font-medium text-muted-foreground">
                {formatDubaiMonthYear()}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Net Balance:{" "}
                <span className="font-mono font-semibold text-[#543825] tabular-nums">
                  {formatAED(employee.balanceSummary.netBalance)}
                </span>
              </p>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:shrink-0">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9.5 sm:h-9 w-full justify-center border-[#D4C3BB] text-xs hover:bg-[#FAF2EE] sm:w-auto"
              onClick={() => {
                setEditTxTarget(null);
                setSalarySheetOpen(true);
              }}
            >
              <Plus className="size-3.5 shrink-0" />
              <span className="truncate">Deduct / Adjust</span>
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-9.5 sm:h-9 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto"
              onClick={() => setBalanceSheetOpen(true)}
            >
              <Eye className="size-3.5 shrink-0" />
              <span className="truncate">View &amp; Manage</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={balanceSheetOpen} onOpenChange={setBalanceSheetOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-4xl max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:p-6">
          <DialogHeader className="space-y-3 border-b border-border/80 pb-3.5 pr-12 sm:pr-14">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <DialogTitle className="flex items-center gap-2 text-sm sm:text-base font-semibold">
                  <Wallet className="size-4 text-[#543825] shrink-0" />
                  <span className="truncate">
                    Salary Statement · {formatDubaiMonthYear()}
                  </span>
                </DialogTitle>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {employee.fullName}
                  {employee.employeeCode ? ` (${employee.employeeCode})` : ""}
                </p>
              </div>
              <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:items-center sm:shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 px-2.5 text-xs whitespace-nowrap border-[#D4C3BB]"
                  onClick={() =>
                    downloadBalanceSheetExcel({
                      filename: `${employee.employeeCode ?? employee.fullName}-balance-sheet-${new Date().toISOString().slice(0, 7)}.csv`,
                      monthLabel: formatDubaiMonthYear(),
                      summaries: [
                        {
                          employeeCode: employee.employeeCode,
                          fullName: employee.fullName,
                          jobDesignation: employee.jobDesignation,
                          employmentStatus: employee.employmentStatus,
                          ...employee.balanceSummary,
                        },
                      ],
                      transactions: employee.salaryTransactions.map((tx) => ({
                        employeeName: employee.fullName,
                        transactionType: tx.transactionType,
                        reason: tx.reason,
                        amount: tx.amount,
                        transactionDate: tx.transactionDate,
                        notes: tx.notes,
                      })),
                    })
                  }
                >
                  <FileSpreadsheet className="size-3.5" />
                  <span>Excel</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 px-2.5 text-xs whitespace-nowrap border-[#D4C3BB]"
                  onClick={() =>
                    downloadBalanceSheetPdf({
                      title: `Salary Balance Sheet · ${employee.fullName}`,
                      monthLabel: formatDubaiMonthYear(),
                      summaries: [
                        {
                          employeeCode: employee.employeeCode,
                          fullName: employee.fullName,
                          jobDesignation: employee.jobDesignation,
                          employmentStatus: employee.employmentStatus,
                          ...employee.balanceSummary,
                        },
                      ],
                      transactions: employee.salaryTransactions.map((tx) => ({
                        employeeName: employee.fullName,
                        transactionType: tx.transactionType,
                        reason: tx.reason,
                        amount: tx.amount,
                        transactionDate: tx.transactionDate,
                        notes: tx.notes,
                      })),
                    })
                  }
                >
                  <Printer className="size-3.5" />
                  <span>PDF</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-8 gap-1.5 bg-[#543825] px-3 text-xs text-white hover:bg-[#6E4F3A] whitespace-nowrap"
                  onClick={() => {
                    setEditTxTarget(null);
                    setSalarySheetOpen(true);
                  }}
                >
                  <Plus className="size-3.5" />
                  <span>Add Entry</span>
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            {/* Compact 6-metric strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 min-w-0">
              <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-secondary/25 px-2.5 py-2">
                <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Monthly Rate
                </p>
                <p className="mt-0.5 truncate font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                  {formatAED(employee.balanceSummary.baseSalary)}
                </p>
              </div>
              <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-secondary/25 px-2.5 py-2">
                <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Prev. Balance
                </p>
                <p className="mt-0.5 truncate font-mono text-xs font-semibold tabular-nums">
                  {formatAED(employee.balanceSummary.previousBalance)}
                </p>
              </div>
              <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-secondary/25 px-2.5 py-2">
                <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Additions
                </p>
                <p className="mt-0.5 truncate font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                  +{formatAED(employee.balanceSummary.totalAdditions)}
                </p>
              </div>
              <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-secondary/25 px-2.5 py-2">
                <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Deductions
                </p>
                <p className="mt-0.5 truncate font-mono text-xs font-semibold text-rose-700 tabular-nums">
                  -{formatAED(employee.balanceSummary.totalDeductions)}
                </p>
              </div>
              <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-secondary/25 px-2.5 py-2">
                <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Paid
                </p>
                <p className="mt-0.5 truncate font-mono text-xs font-semibold tabular-nums">
                  -{formatAED(employee.balanceSummary.totalPayments)}
                </p>
              </div>
              <div className="min-w-0 overflow-hidden rounded-lg border border-[#D4C3BB] bg-[#FAF2EE] px-2.5 py-2">
                <p className="truncate text-[10px] font-medium uppercase tracking-wide text-[#543825]">
                  Net Balance
                </p>
                <p className="mt-0.5 truncate font-mono text-xs font-bold text-[#543825] tabular-nums">
                  {formatAED(employee.balanceSummary.netBalance)}
                </p>
              </div>
            </div>

            {/* Bank Statement: Clean Cards on Mobile, Table on Desktop */}
            <div className="space-y-2 min-w-0">
              <div className="flex items-center justify-between px-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Statement Breakdown
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {statementRows.length} entries
                </p>
              </div>

              {/* Mobile Bank Statement Cards */}
              <div className="space-y-2 sm:hidden">
                {statementRows.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-xl border border-[#D4C3BB] bg-card p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground leading-snug">
                          {row.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {row.dateLabel}
                          </span>
                          {row.badge && (
                            <span
                              className={`inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-semibold leading-none ${
                                row.badge.tone === "danger"
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : row.badge.tone === "success"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : row.badge.tone === "warning"
                                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                                      : row.badge.tone === "gold"
                                        ? "bg-[#F3DBCE]/70 text-[#53443A] border border-[#D4C3BB]"
                                        : "bg-secondary text-muted-foreground border border-border"
                              }`}
                            >
                              {row.badge.label}
                            </span>
                          )}
                          {row.rollbackLabel && (
                            <span className="text-[10px] font-medium text-amber-700">
                              · {row.rollbackLabel}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        {row.debit > 0 ? (
                          <p className="text-xs font-bold text-rose-700">
                            -{formatAED(row.debit)}
                          </p>
                        ) : row.credit > 0 ? (
                          <p className="text-xs font-bold text-emerald-700">
                            +{formatAED(row.credit)}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground">—</p>
                        )}
                      </div>
                    </div>
                    {row.subtext && (
                      <p className="text-[11px] text-muted-foreground">
                        {row.subtext}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-1.5 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="text-muted-foreground">Balance</span>
                        <span className="font-mono font-bold text-[#543825] tabular-nums">
                          {formatAED(row.balance)}
                        </span>
                      </div>
                      {row.tx && row.canModify && (
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-7"
                            title="Edit within 2-day window"
                            onClick={() => {
                              setEditTxTarget(row.tx!);
                              setSalarySheetOpen(true);
                            }}
                          >
                            <Edit3 className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-7 text-destructive hover:bg-rose-50"
                            title="Delete / rollback within 2-day window"
                            onClick={() => setDeleteTxTarget(row.tx!)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto rounded-lg border border-[#D4C3BB] bg-card sm:block">
                <table className="w-full min-w-[600px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#D4C3BB] bg-[#FAF2EE] text-[10px] font-semibold uppercase tracking-wider text-[#50453E]">
                      <th className="px-3 py-2 w-24">Date</th>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2 text-right w-28">Debit (-)</th>
                      <th className="px-3 py-2 text-right w-28">Credit (+)</th>
                      <th className="px-3 py-2 text-right w-28">Balance</th>
                      <th className="px-2 py-2 text-right w-16"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 text-xs">
                    {statementRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-3 py-6 text-center text-xs text-muted-foreground"
                        >
                          No salary entries recorded yet. Use{" "}
                          <span className="font-semibold text-foreground">
                            + Add Entry
                          </span>{" "}
                          or run monthly payroll to record salaries.
                        </td>
                      </tr>
                    )}
                    {statementRows.map((row) => (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-[#FAF2EE]/60"
                      >
                        <td className="px-3 py-2.5 align-top font-mono text-[11px] text-muted-foreground whitespace-nowrap tabular-nums">
                          {row.dateLabel}
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-foreground">
                              {row.title}
                            </span>
                            {row.badge && (
                              <span
                                className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium leading-none ${
                                  row.badge.tone === "danger"
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : row.badge.tone === "success"
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                      : row.badge.tone === "warning"
                                        ? "bg-amber-50 text-amber-800 border border-amber-200"
                                        : row.badge.tone === "gold"
                                          ? "bg-[#F3DBCE]/70 text-[#53443A] border border-[#D4C3BB]"
                                          : "bg-secondary text-muted-foreground border border-border"
                                }`}
                              >
                                {row.badge.label}
                              </span>
                            )}
                            {row.rollbackLabel && (
                              <span className="text-[10px] text-amber-700">
                                · {row.rollbackLabel}
                              </span>
                            )}
                          </div>
                          {row.subtext && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {row.subtext}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top text-right font-mono text-[11px] whitespace-nowrap tabular-nums">
                          {row.debit > 0 ? (
                            <span className="font-medium text-rose-700">
                              {formatAED(row.debit)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground/50">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top text-right font-mono text-[11px] whitespace-nowrap tabular-nums">
                          {row.credit > 0 ? (
                            <span className="font-medium text-emerald-700">
                              {formatAED(row.credit)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground/50">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-top text-right font-mono text-[11px] font-semibold text-foreground whitespace-nowrap tabular-nums">
                          {formatAED(row.balance)}
                        </td>
                        <td className="px-2 py-2 align-top text-right whitespace-nowrap">
                          {row.tx && row.canModify ? (
                            <div className="inline-flex items-center gap-0.5">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-6"
                                title="Edit within 2-day window"
                                onClick={() => {
                                  setEditTxTarget(row.tx!);
                                  setSalarySheetOpen(true);
                                }}
                              >
                                <Edit3 className="size-3" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-6 text-destructive hover:bg-rose-50"
                                title="Delete / rollback within 2-day window"
                                onClick={() => setDeleteTxTarget(row.tx!)}
                              >
                                <Trash2 className="size-3" />
                              </Button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#D4C3BB] bg-[#FAF2EE]/80 text-[11px] font-semibold">
                      <td colSpan={2} className="px-3 py-2.5 text-[#50453E]">
                        Closing Net Balance ({formatDubaiMonthYear()})
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-rose-700 whitespace-nowrap tabular-nums">
                        {formatAED(
                          employee.balanceSummary.totalDeductions +
                            employee.balanceSummary.totalPayments
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-700 whitespace-nowrap tabular-nums">
                        {formatAED(
                          employee.balanceSummary.previousBalance +
                            employee.balanceSummary.totalAdditions
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-[#543825] whitespace-nowrap tabular-nums">
                        {formatAED(employee.balanceSummary.netBalance)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Employee Documents */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="size-4 text-brand-gold-deep" />
            Employee Documents ({currentDocs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {currentDocs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No documents uploaded yet. Upload Passport, Emirates ID, Visa,
              Labour Contract, or Medical Insurance.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {currentDocs.map((doc) => {
                const isImage = doc.mimeType.startsWith("image/");
                const isPdf = doc.mimeType === "application/pdf";
                return (
                  <div
                    key={doc.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xs transition-all hover:border-brand-gold/50 hover:shadow-sm"
                  >
                    {/* Visual Card Preview (Image or PDF) */}
                    <button
                      type="button"
                      disabled={!doc.previewUrl}
                      onClick={() => doc.previewUrl && setPreviewDoc(doc)}
                      className={`group relative w-full overflow-hidden border-b border-border bg-secondary/40 text-left cursor-pointer disabled:cursor-default ${
                        doc.previewUrl && isImage
                          ? "h-36 sm:h-40"
                          : "h-40"
                      }`}
                    >
                      {doc.previewUrl && isImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={doc.previewUrl}
                          alt={doc.title}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      ) : doc.previewUrl && isPdf ? (
                        <>
                          {/* Crisp live PDF page-1 canvas preview on mobile */}
                          <div className="h-full w-full sm:hidden">
                            {isMobile && (
                              <MobilePdfPreview
                                url={doc.previewUrl}
                                fileName={doc.fileName}
                                downloadUrl={doc.downloadUrl}
                                mode="thumbnail"
                              />
                            )}
                          </div>
                          {/* Desktop iframe preview */}
                          <div className="relative hidden h-full w-full bg-white sm:block">
                            <iframe
                              src={`${doc.previewUrl}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
                              title={doc.title}
                              className="h-full w-full border-0 pointer-events-none"
                            />
                            <span className="absolute top-2.5 left-2.5 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs">
                              PDF
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground">
                          <FileText className="size-8 text-brand-gold-deep" />
                          <span className="text-xs font-medium">
                            {doc.documentType}
                          </span>
                        </div>
                      )}
                      {doc.previewUrl && (
                        <span className="absolute bottom-2.5 right-2.5 hidden items-center gap-1 rounded-lg bg-foreground/80 px-2.5 py-1 text-[11px] font-medium text-background opacity-0 transition-opacity group-hover:opacity-100 sm:inline-flex">
                          <Eye className="size-3" />
                          <span>Click to Preview</span>
                        </span>
                      )}
                    </button>

                    {/* Card Details & Actions */}
                    <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-foreground">
                            {doc.title}
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {doc.documentType}
                          </Badge>
                          {doc.expiryStatus === "expired" && (
                            <Badge variant="danger" className="text-[10px]">
                              Expired
                            </Badge>
                          )}
                          {doc.expiryStatus === "expiring" && (
                            <Badge variant="warning" className="text-[10px]">
                              Expiring Soon
                            </Badge>
                          )}
                          {doc.expiryStatus === "valid" && (
                            <Badge variant="success" className="text-[10px]">
                              Valid
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {doc.fileName}
                          {doc.documentNumber
                            ? ` · #${
                                doc.documentType === "EMIRATES_ID"
                                  ? formatEmiratesId(doc.documentNumber)
                                  : doc.documentNumber
                              }`
                            : ""}
                        </p>
                        {doc.expiresAt && (
                          <p className="text-[11px] text-muted-foreground">
                            Expires {formatDubaiDate(doc.expiresAt)}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 border-t border-border/80 pt-3">
                        {doc.previewUrl && (
                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            className="flex-1 h-9 sm:h-8 rounded-lg bg-[#543825] px-2 text-[11px] sm:text-xs text-white hover:bg-[#6E4F3A]"
                            onClick={() => setPreviewDoc(doc)}
                          >
                            <Eye className="size-3.5 shrink-0" />
                            <span>View</span>
                          </Button>
                        )}
                        {doc.downloadUrl && (
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="flex-1 h-9 sm:h-8 rounded-lg border-[#D4C3BB] px-2 text-[11px] sm:text-xs hover:bg-[#FAF2EE]"
                          >
                            <a href={doc.downloadUrl}>
                              <Download className="size-3.5 shrink-0 text-[#543825]" />
                              <span className="hidden sm:inline">Download</span>
                              <span className="sm:hidden">Save</span>
                            </a>
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 sm:h-8 rounded-lg border-[#D4C3BB] px-2.5 text-[11px] sm:text-xs hover:bg-[#FAF2EE]"
                          title="Replace document"
                          onClick={() => {
                            setReplaceTarget({
                              id: doc.id,
                              documentType: doc.documentType,
                              title: doc.title,
                              documentNumber: doc.documentNumber,
                            });
                            setDocOpen(true);
                          }}
                        >
                          <RefreshCw className="size-3.5 shrink-0" />
                          <span className="hidden sm:inline">Replace</span>
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          title="Delete document"
                          className="size-9 sm:size-8 shrink-0 rounded-lg text-destructive hover:bg-rose-50"
                          onClick={() => setDeleteTarget(doc)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Historical Replaced Documents */}
      {historicalDocs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              Historical Document Records ({historicalDocs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {historicalDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2.5 text-xs"
              >
                {doc.previewUrl ? (
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="min-w-0 text-left transition-colors hover:text-brand-gold-deep"
                  >
                    <span className="font-medium underline-offset-2 hover:underline">
                      {doc.title}
                    </span>{" "}
                    ({doc.documentType}) · {doc.fileName}
                  </button>
                ) : (
                  <div className="min-w-0">
                    <span className="font-medium">{doc.title}</span> (
                    {doc.documentType}) · {doc.fileName}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {doc.previewUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1.5 px-2.5 text-xs"
                      onClick={() => setPreviewDoc(doc)}
                    >
                      <Eye className="size-3.5" />
                      <span>View</span>
                    </Button>
                  )}
                  {doc.downloadUrl && (
                    <a
                      href={doc.downloadUrl}
                      className="font-medium text-brand-gold-deep hover:underline"
                    >
                      Download
                    </a>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:bg-rose-50"
                    onClick={() => setDeleteTarget(doc)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <EmployeeFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        initialEmployee={employee}
        onSuccess={() => router.refresh()}
      />

      <EmployeeDocumentSheet
        key={replaceTarget?.id ?? "new-doc"}
        open={docOpen}
        onOpenChange={setDocOpen}
        employeeId={employee.id}
        replaceTarget={replaceTarget}
        onSuccess={() => router.refresh()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Document"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Document"
        destructive
        loading={deleting}
        onConfirm={handleDeleteDoc}
      />

      <SalaryTransactionSheet
        key={editTxTarget?.id ?? "new-emp-tx"}
        open={salarySheetOpen}
        onOpenChange={setSalarySheetOpen}
        fixedEmployeeId={employee.id}
        fixedEmployeeName={employee.fullName}
        fixedMonthlySalary={employee.totalMonthlySalary}
        initialTransaction={editTxTarget}
        onSuccess={() => router.refresh()}
      />

      <ConfirmDialog
        open={Boolean(deleteTxTarget)}
        onOpenChange={(v) => !v && setDeleteTxTarget(null)}
        title="Remove Balance Sheet Entry?"
        description={
          deleteTxTarget
            ? `Remove "${deleteTxTarget.reason}" (${formatAED(deleteTxTarget.amount)})?`
            : ""
        }
        confirmLabel="Remove Entry"
        destructive
        loading={deletingTx}
        onConfirm={handleDeleteSalaryTx}
      />

      {/* In-App Document Preview Modal (Image or PDF) */}
      <Dialog
        open={Boolean(previewDoc)}
        onOpenChange={(v) => !v && setPreviewDoc(null)}
      >
        <DialogContent className="max-w-3xl">
          {previewDoc && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center justify-between gap-2 pr-8">
                  <span className="truncate">{previewDoc.title}</span>
                  <div className="flex items-center gap-2">
                    {previewDoc.downloadUrl && (
                      <Button asChild size="sm" variant="outline">
                        <a href={previewDoc.downloadUrl}>
                          <Download className="size-3.5" />
                          <span>Download</span>
                        </a>
                      </Button>
                    )}
                    {previewDoc.previewUrl && (
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={previewDoc.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink className="size-3.5" />
                          <span>Open</span>
                        </a>
                      </Button>
                    )}
                  </div>
                </DialogTitle>
              </DialogHeader>

              <div className="mt-2 flex items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary/30">
                {previewDoc.previewUrl &&
                previewDoc.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewDoc.previewUrl}
                    alt={previewDoc.title}
                    className="max-h-[72vh] w-auto object-contain"
                  />
                ) : previewDoc.previewUrl &&
                  previewDoc.mimeType === "application/pdf" ? (
                  <>
                    {/* Live full-page PDF canvas preview on mobile (identical look to PC) */}
                    <div className="w-full sm:hidden">
                      {isMobile && (
                        <MobilePdfPreview
                          url={previewDoc.previewUrl}
                          fileName={previewDoc.fileName}
                          downloadUrl={previewDoc.downloadUrl}
                          mode="full"
                        />
                      )}
                    </div>
                    {/* Desktop full-width PDF iframe */}
                    <iframe
                      src={`${previewDoc.previewUrl}#view=FitH`}
                      title={previewDoc.title}
                      className="hidden h-[72vh] w-full border-0 bg-white sm:block"
                    />
                  </>
                ) : (
                  <div className="p-10 text-center text-sm text-muted-foreground">
                    Preview not available for this file type. Use Download above.
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
