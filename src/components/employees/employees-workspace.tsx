"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Landmark,
  Phone,
  ReceiptText,
  Search,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import {
  cn,
  formatAED,
  formatDubaiDate,
  formatEmiratesId,
  formatUaePhone,
} from "@/lib/utils";
import { NationalityDisplay } from "@/components/employees/nationality-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/crm/empty-state";
import { FilterSheet } from "@/components/crm/filter-sheet";
import { Pagination } from "@/components/crm/pagination";
import { StatusBadge, type StatusTone } from "@/components/crm/status-badge";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { EmployeeFormSheet } from "@/components/employees/employee-form-sheet";
import { BulkPayrollDialog } from "@/components/employees/bulk-payroll-dialog";

export interface EmployeeListItem {
  id: string;
  employeeCode: string | null;
  fullName: string;
  photoUrl: string | null;
  passportNumber: string;
  emiratesIdNumber?: string | null;
  nationality: string;
  mobileNumber: string;
  jobDesignation: string;
  department: string;
  employmentStatus: string;
  basicSalary: number;
  allowances: number;
  totalMonthlySalary: number;
  previousSalaryBalance: number;
  joiningDate: string;
  documentsCount: number;
  expiringAlerts?: Array<{
    documentType: string;
    title: string;
    expiresAt: string;
    daysRemaining: number;
    status: "expired" | "expiring";
  }>;
}

function mapStatus(status: string): StatusTone {
  switch (status) {
    case "ACTIVE":
      return "active";
    case "PROBATION":
    case "ON_LEAVE":
      return "pending";
    case "RESIGNED":
    case "TERMINATED":
      return "cancelled";
    default:
      return "draft";
  }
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

function formatDocLabel(docType: string, title?: string): string {
  switch (docType) {
    case "EMIRATES_ID":
      return "EID";
    case "VISA":
      return "Visa";
    case "PASSPORT":
      return "Passport";
    case "LABOUR_CARD":
      return "Labour Card";
    case "CONTRACT":
      return "Contract";
    case "INSURANCE":
      return "Insurance";
    default:
      return title || docType.replace(/_/g, " ");
  }
}

export function EmployeesWorkspace({
  initialItems,
  initialTotal,
  initialSummary,
}: {
  initialItems: EmployeeListItem[];
  initialTotal: number;
  initialDepartments?: string[];
  initialSummary: {
    activeCount: number;
    expiringDocsCount: number;
    monthlyPayrollAed: number;
  };
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<EmployeeListItem[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [summary, setSummary] = React.useState(initialSummary);

  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [expiringOnly, setExpiringOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(
    Math.max(1, Math.ceil(initialTotal / 20))
  );
  const [addOpen, setAddOpen] = React.useState(false);
  const [bulkPayrollOpen, setBulkPayrollOpen] = React.useState(false);
  const [showSalaries, setShowSalaries] = React.useState(false);
  const [hoveredPhoto, setHoveredPhoto] = React.useState<{
    src: string;
    name: string;
    code: string | null;
    x: number;
    y: number;
  } | null>(null);

  React.useEffect(() => {
    if (!hoveredPhoto) return;
    const clear = () => setHoveredPhoto(null);
    window.addEventListener("scroll", clear, { passive: true, capture: true });
    return () => window.removeEventListener("scroll", clear, true);
  }, [hoveredPhoto]);

  const showPhotoPreview = React.useCallback(
    (e: EmployeeListItem, el: HTMLElement) => {
      if (!e.photoUrl) return;
      const rect = el.getBoundingClientRect();
      const previewW = 192;
      const previewH = 268;
      const spaceRight = window.innerWidth - rect.right;
      const x =
        spaceRight > previewW + 24
          ? rect.right + 12
          : Math.max(12, rect.left - previewW - 12);
      const y = Math.min(
        Math.max(12, rect.top - 40),
        Math.max(12, window.innerHeight - previewH - 12)
      );
      setHoveredPhoto({
        src: e.photoUrl,
        name: e.fullName,
        code: e.employeeCode,
        x,
        y,
      });
    },
    []
  );

  const fetchEmployees = React.useCallback(
    async (opts?: { q?: string; st?: string; p?: number }) => {
      const params = new URLSearchParams({
        search: opts?.q ?? search,
        status: opts?.st ?? status,
        page: String(opts?.p ?? page),
        pageSize: "20",
      });
      const res = await fetch(`/api/employees?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        if (data.summary) setSummary(data.summary);
      }
    },
    [search, status, page]
  );

  const didMountRef = React.useRef(false);
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetchEmployees({ q: search, st: status, p: page });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, status, page, fetchEmployees]);

  const displayedItems = React.useMemo(() => {
    if (!expiringOnly) return items;
    return items.filter(
      (e) => e.expiringAlerts && e.expiringAlerts.length > 0
    );
  }, [items, expiringOnly]);

  const stats = React.useMemo(() => {
    const onLeaveCount = items.filter(
      (e) => e.employmentStatus === "ON_LEAVE"
    ).length;
    const prevBalStaff = items.filter((e) => e.previousSalaryBalance > 0);
    const totalPrevBal = prevBalStaff.reduce(
      (sum, e) => sum + e.previousSalaryBalance,
      0
    );
    return {
      onLeaveCount,
      prevBalCount: prevBalStaff.length,
      totalPrevBal,
    };
  }, [items]);

  const columns: ColumnDef<EmployeeListItem>[] = [
    {
      key: "employee",
      header: "Employee",
      className: "pl-4 pr-2",
      cell: (e) => (
        <div className="flex items-center gap-2.5">
          {e.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={e.photoUrl}
              alt={e.fullName}
              onMouseEnter={(ev) => showPhotoPreview(e, ev.currentTarget)}
              onMouseLeave={() => setHoveredPhoto(null)}
              className="h-14 w-11 cursor-zoom-in rounded-lg object-cover object-top border border-[#D4C3BB] shrink-0 transition-transform duration-200 hover:scale-105"
            />
          ) : (
            <span className="flex h-14 w-11 shrink-0 items-center justify-center rounded-lg border border-[#D4C3BB] bg-[#F3DBCE] text-xs font-semibold text-[#53443A]">
              {getInitials(e.fullName) || "EM"}
            </span>
          )}
          <div className="min-w-0">
            <Link
              href={`/employees/${e.id}`}
              className="text-[13px] font-semibold uppercase text-foreground hover:text-[#543825] transition-colors whitespace-nowrap"
            >
              {e.fullName}
            </Link>
            <p className="font-mono text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
              {e.employeeCode ?? "—"} · <NationalityDisplay nationality={e.nationality} />
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Designation",
      className: "px-2 whitespace-nowrap",
      cell: (e) => (
        <span className="text-xs uppercase text-foreground">
          {e.jobDesignation}
        </span>
      ),
    },
    {
      key: "mobile",
      header: "Mobile",
      className: "px-2 whitespace-nowrap",
      cell: (e) => (
        <p className="inline-flex items-center gap-1 font-mono text-xs font-medium tracking-tight text-foreground tabular-nums whitespace-nowrap">
          <Phone
            className="size-3 shrink-0 text-[#8F7666]"
            aria-hidden="true"
          />
          <span>{formatUaePhone(e.mobileNumber)}</span>
        </p>
      ),
    },
    {
      key: "emiratesId",
      header: "Emirates ID",
      className: "px-2 whitespace-nowrap",
      cell: (e) => (
        <span className="font-mono text-xs font-medium text-foreground tabular-nums whitespace-nowrap">
          {e.emiratesIdNumber ? formatEmiratesId(e.emiratesIdNumber) : "—"}
        </span>
      ),
    },
    {
      key: "documents",
      header: "Documents",
      className: "px-2 whitespace-nowrap",
      cell: (e) => {
        const alerts = e.expiringAlerts ?? [];
        const hasAlerts = alerts.length > 0;

        return (
          <div className="flex flex-wrap items-center gap-1">
            {hasAlerts ? (
              alerts.map((al, idx) => (
                <span
                  key={idx}
                  title={`${formatDocLabel(al.documentType, al.title)} — ${
                    al.daysRemaining < 0
                      ? `Expired on ${formatDubaiDate(al.expiresAt)}`
                      : `Expires ${formatDubaiDate(al.expiresAt)} (${al.daysRemaining}d left)`
                  }`}
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap",
                    al.status === "expired"
                      ? "bg-[#FEF2F2] text-[#991B1B]"
                      : "bg-[#FEF3C7] text-[#78350F]"
                  )}
                >
                  {formatDocLabel(al.documentType, al.title)}{" "}
                  {al.daysRemaining < 0
                    ? "Expired"
                    : `${al.daysRemaining}d left`}
                </span>
              ))
            ) : (
              <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#166534] whitespace-nowrap">
                Docs Valid
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      className: "px-2 whitespace-nowrap",
      cell: (e) => (
        <StatusBadge
          status={mapStatus(e.employmentStatus)}
          label={e.employmentStatus}
        />
      ),
    },
    {
      key: "salary",
      header: (
        <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
          <span>Monthly Salary</span>
          <button
            type="button"
            onClick={() => setShowSalaries((v) => !v)}
            aria-label={showSalaries ? "Hide salaries" : "Show salaries"}
            title={showSalaries ? "Hide salaries" : "Show salaries"}
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-[#D4C3BB]/80 bg-[#FAF2EE] text-[#543825] transition-all duration-150 hover:bg-[#F3DBCE] active:scale-90 cursor-pointer"
          >
            {showSalaries ? (
              <EyeOff className="size-3.5" />
            ) : (
              <Eye className="size-3.5" />
            )}
          </button>
        </span>
      ),
      className: "px-2 text-right whitespace-nowrap",
      cell: (e) => {
        const stopped =
          e.employmentStatus === "RESIGNED" ||
          e.employmentStatus === "TERMINATED";
        return (
          <div className="text-right space-y-0.5 whitespace-nowrap">
            <p
              className={
                stopped
                  ? "font-mono text-xs text-muted-foreground"
                  : "font-mono text-[13px] font-semibold text-foreground tabular-nums"
              }
            >
              {stopped
                ? "Not counted"
                : showSalaries
                  ? formatAED(e.totalMonthlySalary)
                  : "AED ••••••"}
            </p>
            {e.previousSalaryBalance > 0 ? (
              <p className="font-mono text-[11px] font-medium text-[#B45309] tabular-nums whitespace-nowrap">
                Prev. Bal:{" "}
                {showSalaries
                  ? formatAED(e.previousSalaryBalance)
                  : "AED ••••"}
              </p>
            ) : (
              !stopped && (
                <p className="text-[11px] text-muted-foreground">Settled</p>
              )
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Action",
      className: "pl-2 pr-4 text-right whitespace-nowrap",
      cell: (e) => (
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-8 rounded-lg px-2.5 text-xs border-[#D4C3BB] hover:bg-[#FAF2EE]"
        >
          <Link href={`/employees/${e.id}`}>
            <Eye className="size-3.5 text-[#543825]" />
            <span>Profile</span>
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DBCE] text-[#53443A]">
            <UserCheck className="size-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-[22px] font-semibold tracking-tight text-foreground">
                Employees
              </h1>
              <span className="rounded-full bg-[#F5ECE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#50453E]">
                HR &amp; Payroll
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {total} staff member{total === 1 ? "" : "s"} · Profiles, salaries,
              visas &amp; documents.
            </p>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => setBulkPayrollOpen(true)}
            className="col-span-2 h-10 w-full justify-center border-[#9e7d1e]/40 bg-[#FAF6EB] text-xs font-semibold text-[#6E5310] hover:bg-[#F3E9CE] sm:col-span-1 sm:w-auto sm:text-sm"
          >
            <Wallet className="size-4 shrink-0" />
            <span className="truncate">Run Payroll</span>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-10 w-full justify-center border-[#D4C3BB] text-xs hover:bg-[#FAF2EE] sm:w-auto sm:text-sm"
          >
            <Link href="/employees/balance-sheet">
              <Landmark className="size-4 shrink-0" />
              <span className="truncate">Balance Sheet</span>
            </Link>
          </Button>
          <Button
            type="button"
            onClick={() => setAddOpen(true)}
            className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
          >
            <UserPlus className="size-4 shrink-0" />
            <span className="truncate">Add Employee</span>
          </Button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Card className="overflow-hidden border-[#D4C3BB] bg-card">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Active Staff</span>
              <Users className="size-3.5 sm:size-4 shrink-0 text-[#543825]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-semibold tabular-nums text-foreground truncate">
              {summary.activeCount}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {stats.onLeaveCount} on leave · {total} total
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Monthly Salary</span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSalaries((v) => !v)}
                  aria-label={showSalaries ? "Hide salaries" : "Show salaries"}
                  title={showSalaries ? "Hide salaries" : "Show salaries"}
                  className="inline-flex size-6 items-center justify-center rounded-md border border-[#D4C3BB]/80 bg-[#FAF2EE] text-[#543825] transition-all duration-150 hover:bg-[#F3DBCE] active:scale-90 cursor-pointer"
                >
                  {showSalaries ? (
                    <EyeOff className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                </button>
                <Wallet className="size-3.5 sm:size-4 shrink-0 text-[#15803D]" />
              </div>
            </div>
            <p className="font-mono text-[14px] sm:text-xl lg:text-2xl font-semibold tabular-nums text-foreground truncate">
              {showSalaries
                ? formatAED(summary.monthlyPayrollAed)
                : "AED ••••••"}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              Active payroll
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Prev. Balances</span>
              <ReceiptText className="size-3.5 sm:size-4 shrink-0 text-[#B45309]" />
            </div>
            <p className="font-mono text-[14px] sm:text-xl lg:text-2xl font-semibold tabular-nums text-[#B45309] truncate">
              {showSalaries ? formatAED(stats.totalPrevBal) : "AED ••••••"}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {stats.prevBalCount} carry-over
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Expiring Docs</span>
              <AlertTriangle className="size-3.5 sm:size-4 shrink-0 text-[#B91C1C]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-semibold tabular-nums text-[#B91C1C] truncate">
              {summary.expiringDocsCount}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              EID / Visa ≤60D
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search name, code, passport, mobile..."
            className="pl-9 rounded-lg h-10"
          />
        </div>

        <FilterSheet
          title="Filter Employees"
          activeCount={(status !== "all" ? 1 : 0) + (expiringOnly ? 1 : 0)}
          onReset={() => {
            setStatus("all");
            setExpiringOnly(false);
            setPage(1);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="m-emp-st">Status</Label>
            <Select
              id="m-emp-st"
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PROBATION">Probation</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="RESIGNED">Resigned</option>
              <option value="TERMINATED">Terminated</option>
            </Select>
          </div>
        </FilterSheet>

        <div className="hidden md:flex items-center gap-2">
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            wrapperClassName="w-40"
            className="rounded-lg h-10"
          >
            <option value="all">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PROBATION">Probation</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="RESIGNED">Resigned</option>
            <option value="TERMINATED">Terminated</option>
          </Select>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowSalaries((v) => !v)}
          className="h-10 rounded-lg px-3 text-xs gap-1.5 border-[#D4C3BB] md:hidden"
        >
          {showSalaries ? (
            <EyeOff className="size-3.5 text-[#543825]" />
          ) : (
            <Eye className="size-3.5 text-[#543825]" />
          )}
          <span>{showSalaries ? "Hide Salary" : "Show Salary"}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setExpiringOnly((v) => !v)}
          className={cn(
            "h-10 rounded-lg px-3 text-xs gap-1.5 ml-auto",
            expiringOnly
              ? "border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] hover:bg-rose-100"
              : "border-[#D4C3BB]"
          )}
        >
          <AlertTriangle className="size-3.5" />
          <span>Expiring Docs Only</span>
        </Button>
      </div>

      <ResponsiveDataView
        data={displayedItems}
        keyExtractor={(e) => e.id}
        columns={columns}
        emptyState={
          <EmptyState
            icon={UserCheck}
            title={
              search || status !== "all" || expiringOnly
                ? "No Matching Employees"
                : "No Employees Added Yet"
            }
            description={
              search || status !== "all" || expiringOnly
                ? "Try clearing your search or filters."
                : "Add your first team member to manage their profile, salary, and documents."
            }
            action={
              <Button
                type="button"
                onClick={() => setAddOpen(true)}
                className="bg-[#543825] text-white hover:bg-[#6E4F3A]"
              >
                <UserPlus className="size-4" />
                <span>Add Employee</span>
              </Button>
            }
          />
        }
        renderMobileCard={(e) => {
          const stopped =
            e.employmentStatus === "RESIGNED" ||
            e.employmentStatus === "TERMINATED";
          const alerts = e.expiringAlerts ?? [];
          const hasAlerts = alerts.length > 0;
          const formattedEid = e.emiratesIdNumber
            ? formatEmiratesId(e.emiratesIdNumber)
            : null;

          return (
            <Link href={`/employees/${e.id}`} className="block">
              <Card className="border-[#D4C3BB] transition-colors hover:border-[#543825]/40">
                <CardContent className="p-3.5 space-y-3">
                  {/* Header: Photo + Identity + Status */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      {e.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={e.photoUrl}
                          alt={e.fullName}
                          className="h-16 w-14 rounded-xl object-cover object-top border border-[#D4C3BB] shrink-0"
                        />
                      ) : (
                        <span className="flex h-16 w-14 shrink-0 items-center justify-center rounded-xl border border-[#D4C3BB] bg-[#F3DBCE] text-sm font-semibold text-[#53443A]">
                          {getInitials(e.fullName) || "EM"}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold uppercase text-foreground">
                          {e.fullName}
                        </p>
                        <p className="truncate text-[11px] font-medium uppercase text-muted-foreground">
                          {e.jobDesignation}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground tabular-nums">
                          {e.employeeCode ?? "—"} ·{" "}
                          <NationalityDisplay nationality={e.nationality} />
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge
                        status={mapStatus(e.employmentStatus)}
                        label={e.employmentStatus}
                      />
                    </div>
                  </div>

                  {/* Structured Details Grid */}
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-border/70 bg-[#FAF2EE]/60 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Mobile
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-foreground tabular-nums">
                        <Phone
                          className="size-3 shrink-0 text-[#8F7666]"
                          aria-hidden="true"
                        />
                        {formatUaePhone(e.mobileNumber)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Emirates ID
                      </span>
                      <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                        {formattedEid ?? "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Documents
                      </span>
                      <div className="flex flex-wrap justify-end gap-1">
                        {hasAlerts ? (
                          alerts.map((al, idx) => (
                            <span
                              key={idx}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap",
                                al.status === "expired"
                                  ? "bg-[#FEF2F2] text-[#991B1B]"
                                  : "bg-[#FEF3C7] text-[#78350F]"
                              )}
                            >
                              <AlertTriangle className="size-2.5" />
                              {formatDocLabel(al.documentType, al.title)}{" "}
                              {al.daysRemaining < 0
                                ? "Expired"
                                : `${al.daysRemaining}d left`}
                            </span>
                          ))
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#166534] whitespace-nowrap">
                            Docs Valid
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer: Salary + Prev. Bal */}
                  <div className="flex items-end justify-between gap-2 border-t border-border pt-2.5 text-xs">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {e.documentsCount} docs uploaded
                    </span>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Monthly Salary
                      </p>
                      <p
                        className={
                          stopped
                            ? "font-mono text-xs text-muted-foreground"
                            : "font-mono text-sm font-semibold text-foreground tabular-nums"
                        }
                      >
                        {stopped
                          ? "Not counted"
                          : showSalaries
                            ? formatAED(e.totalMonthlySalary)
                            : "AED ••••••"}
                      </p>
                      {e.previousSalaryBalance > 0 && (
                        <p className="font-mono text-[11px] font-medium text-[#B45309] tabular-nums">
                          Prev. Bal:{" "}
                          {showSalaries
                            ? formatAED(e.previousSalaryBalance)
                            : "AED ••••"}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        }}
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={(p) => setPage(p)}
      />

      <EmployeeFormSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        onSuccess={() => {
          fetchEmployees({ q: search, st: status, p: 1 });
          router.refresh();
        }}
      />

      <BulkPayrollDialog
        open={bulkPayrollOpen}
        onOpenChange={setBulkPayrollOpen}
        employees={items}
        onSuccess={() => {
          fetchEmployees({ q: search, st: status, p: page });
          router.refresh();
        }}
      />

      {hoveredPhoto && (
        <div
          style={{ left: hoveredPhoto.x, top: hoveredPhoto.y }}
          className="pointer-events-none fixed z-50 w-48 rounded-xl border border-[#D4C3BB] bg-white p-2 shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hoveredPhoto.src}
            alt={hoveredPhoto.name}
            className="h-56 w-full rounded-lg bg-[#F5ECE9] object-cover object-top"
          />
          <div className="mt-2 px-1">
            <p className="truncate text-xs font-semibold text-[#1E1B19]">
              {hoveredPhoto.name}
            </p>
            {hoveredPhoto.code && (
              <p className="font-mono text-[10px] text-muted-foreground">
                {hoveredPhoto.code}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
