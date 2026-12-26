"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Eye,
  Plus,
  Search,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/crm/page-header";
import { StatCard } from "@/components/crm/stat-card";
import { EmptyState } from "@/components/crm/empty-state";
import { FilterSheet } from "@/components/crm/filter-sheet";
import { Pagination } from "@/components/crm/pagination";
import { StatusBadge, type StatusTone } from "@/components/crm/status-badge";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { EmployeeFormSheet } from "@/components/employees/employee-form-sheet";

export interface EmployeeListItem {
  id: string;
  employeeCode: string | null;
  fullName: string;
  photoUrl: string | null;
  passportNumber: string;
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
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(
    Math.max(1, Math.ceil(initialTotal / 20))
  );
  const [addOpen, setAddOpen] = React.useState(false);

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

  React.useEffect(() => {
    const timer = setTimeout(() => {
      fetchEmployees({ q: search, st: status, p: page });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, status, page, fetchEmployees]);

  const columns: ColumnDef<EmployeeListItem>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (e) => (
        <div className="flex items-center gap-3">
          {e.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={e.photoUrl}
              alt={e.fullName}
              className="size-10 rounded-xl object-cover border border-border shrink-0"
            />
          ) : (
            <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-xs font-semibold text-foreground shrink-0">
              {e.fullName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/employees/${e.id}`}
                className="font-semibold text-foreground hover:text-brand-gold-deep"
              >
                {e.fullName}
              </Link>
              {e.expiringAlerts && e.expiringAlerts.length > 0 && (
                <div className="group/expiry relative inline-flex">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold cursor-help ${
                      e.expiringAlerts.some((a) => a.status === "expired")
                        ? "border-rose-300 bg-rose-50 text-rose-700"
                        : "border-amber-300 bg-amber-50 text-amber-800"
                    }`}
                  >
                    <AlertTriangle className="size-3" />
                    <span>
                      {e.expiringAlerts.some((a) => a.status === "expired")
                        ? "ID/Visa Expired"
                        : "ID/Visa Expiring"}
                    </span>
                  </span>
                  <div className="pointer-events-none invisible opacity-0 group-hover/expiry:visible group-hover/expiry:opacity-100 transition-opacity absolute left-0 top-full z-30 mt-1.5 w-64 rounded-xl border border-border bg-card p-3 text-xs shadow-lg">
                    <p className="font-semibold text-foreground mb-1.5">
                      Document Expiry Alert
                    </p>
                    <div className="space-y-1">
                      {e.expiringAlerts.map((al, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="font-medium text-foreground">
                            {al.documentType === "EMIRATES_ID"
                              ? "Emirates ID"
                              : "Visa"}
                          </span>
                          <span
                            className={
                              al.status === "expired"
                                ? "font-mono text-rose-700 font-semibold"
                                : "font-mono text-amber-800 font-semibold"
                            }
                          >
                            {al.daysRemaining < 0
                              ? `Expired (${formatDubaiDate(al.expiresAt)})`
                              : `${al.daysRemaining}d left · ${formatDubaiDate(al.expiresAt)}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {e.employeeCode ?? "—"} · {e.nationality}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Designation",
      cell: (e) => (
        <span className="text-xs font-medium text-foreground">
          {e.jobDesignation}
        </span>
      ),
    },
    {
      key: "contact",
      header: "Mobile & Passport",
      cell: (e) => (
        <div className="font-mono text-xs">
          <p>{e.mobileNumber}</p>
          <p className="text-muted-foreground">{e.passportNumber}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (e) => (
        <StatusBadge
          status={mapStatus(e.employmentStatus)}
          label={e.employmentStatus}
        />
      ),
    },
    {
      key: "salary",
      header: "Monthly Salary",
      className: "text-right",
      cell: (e) => {
        const stopped =
          e.employmentStatus === "RESIGNED" ||
          e.employmentStatus === "TERMINATED";
        return (
          <div className="text-right">
            <span
              className={
                stopped
                  ? "font-mono text-xs text-muted-foreground"
                  : "font-mono font-semibold text-foreground"
              }
            >
              {stopped ? "Not counted" : formatAED(e.totalMonthlySalary)}
            </span>
            {e.previousSalaryBalance > 0 && (
              <p className="font-mono text-[11px] text-amber-800">
                Prev. Bal: {formatAED(e.previousSalaryBalance)}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (e) => (
        <Button
          asChild
          variant="outline"
          size="sm"
          className="rounded-lg border-border/80 hover:border-brand-gold/50 hover:bg-accent/50"
        >
          <Link href={`/employees/${e.id}`}>
            <Eye className="size-3.5 text-brand-gold-deep" />
            <span>Profile</span>
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employees"
        description={`${total} staff member${total === 1 ? "" : "s"} · Profiles, salaries, and documents.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/employees/balance-sheet">
                <Wallet className="size-4" />
                <span>Balance Sheet</span>
              </Link>
            </Button>
            <Button type="button" onClick={() => setAddOpen(true)}>
              <Plus className="size-4" />
              <span>Add Employee</span>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          title="Active Staff"
          value={String(summary.activeCount)}
          icon={Users}
          accent
        />
        <StatCard
          title="Monthly Salary Total"
          value={formatAED(summary.monthlyPayrollAed)}
          icon={Wallet}
        />
        <StatCard
          title="Expiring Docs (≤60d)"
          value={String(summary.expiringDocsCount)}
          icon={AlertTriangle}
        />
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search name, code, passport, mobile..."
            className="pl-9"
          />
        </div>

        <FilterSheet
          title="Filter Employees"
          activeCount={status !== "all" ? 1 : 0}
          onReset={() => {
            setStatus("all");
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
            wrapperClassName="w-36"
          >
            <option value="all">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PROBATION">Probation</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="RESIGNED">Resigned</option>
            <option value="TERMINATED">Terminated</option>
          </Select>
        </div>
      </div>

      <ResponsiveDataView
        data={items}
        keyExtractor={(e) => e.id}
        columns={columns}
        emptyState={
          <EmptyState
            icon={UserCheck}
            title="No Employees Added Yet"
            description="Add your first team member to manage their profile, salary, and documents."
            action={
              <Button type="button" onClick={() => setAddOpen(true)}>
                <Plus className="size-4" />
                <span>Add First Employee</span>
              </Button>
            }
          />
        }
        renderMobileCard={(e) => (
          <Link href={`/employees/${e.id}`} className="block">
            <Card>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {e.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={e.photoUrl}
                        alt={e.fullName}
                        className="size-10 rounded-xl object-cover border border-border shrink-0"
                      />
                    ) : (
                      <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-xs font-semibold">
                        {e.fullName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold">{e.fullName}</p>
                        {e.expiringAlerts && e.expiringAlerts.length > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                              e.expiringAlerts.some(
                                (a) => a.status === "expired"
                              )
                                ? "border-rose-300 bg-rose-50 text-rose-700"
                                : "border-amber-300 bg-amber-50 text-amber-800"
                            }`}
                          >
                            <AlertTriangle className="size-2.5" />
                            <span>
                              {e.expiringAlerts.some(
                                (a) => a.status === "expired"
                              )
                                ? "Expired"
                                : "Expiring"}
                            </span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {e.jobDesignation}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={mapStatus(e.employmentStatus)}
                    label={e.employmentStatus}
                  />
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                  <span className="text-muted-foreground">
                    Joined {formatDubaiDate(e.joiningDate)} · {e.documentsCount}{" "}
                    docs
                  </span>
                  <div className="text-right">
                    <span
                      className={
                        e.employmentStatus === "RESIGNED" ||
                        e.employmentStatus === "TERMINATED"
                          ? "font-mono text-xs text-muted-foreground"
                          : "font-mono font-semibold text-foreground"
                      }
                    >
                      {e.employmentStatus === "RESIGNED" ||
                      e.employmentStatus === "TERMINATED"
                        ? "Not counted"
                        : formatAED(e.totalMonthlySalary)}
                    </span>
                    {e.previousSalaryBalance > 0 && (
                      <p className="font-mono text-[11px] text-amber-800">
                        Prev. Bal: {formatAED(e.previousSalaryBalance)}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        )}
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
    </div>
  );
}
