"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  MapPin,
  Phone,
  Search,
  Sparkles,
  User,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { cn, formatAED, formatDubaiDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/crm/empty-state";
import { FilterSheet } from "@/components/crm/filter-sheet";
import { Pagination } from "@/components/crm/pagination";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { CustomerFormSheet } from "@/components/customers/customer-form-sheet";

export interface CustomerListItem {
  id: string;
  customerCode: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  whatsapp: string | null;
  country: string;
  city: string | null;
  area: string | null;
  totalOrders: number;
  totalSpent: number;
  outstandingBalance: number;
  lastOrderDate: string | null;
  addressesCount: number;
}

interface CustomersWorkspaceProps {
  initialItems: CustomerListItem[];
  initialTotal: number;
  initialCountries: string[];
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

export function CustomersWorkspace({
  initialItems,
  initialTotal,
  initialCountries,
}: CustomersWorkspaceProps) {
  const router = useRouter();
  const [items, setItems] = React.useState<CustomerListItem[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [countries, setCountries] = React.useState<string[]>(initialCountries);
  const [search, setSearch] = React.useState("");
  const [country, setCountry] = React.useState("all");
  const [dueOnly, setDueOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(
    Math.max(1, Math.ceil(initialTotal / 20))
  );
  const [loading, setLoading] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);

  const fetchCustomers = React.useCallback(
    async (opts?: { q?: string; c?: string; p?: number }) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          search: opts?.q ?? search,
          country: opts?.c ?? country,
          page: String(opts?.p ?? page),
          pageSize: "20",
        });
        const res = await fetch(`/api/customers?${params.toString()}`);
        const data = await res.json();
        if (res.ok) {
          setItems(data.items ?? []);
          setTotal(data.total ?? 0);
          setTotalPages(data.totalPages ?? 1);
          if (Array.isArray(data.countries)) {
            setCountries(data.countries);
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [search, country, page]
  );

  const didMountRef = React.useRef(false);
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetchCustomers({ q: search, c: country, p: page });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, country, page, fetchCustomers]);

  const displayedItems = React.useMemo(() => {
    if (!dueOnly) return items;
    return items.filter((c) => c.outstandingBalance > 0);
  }, [items, dueOnly]);

  const stats = React.useMemo(() => {
    const uaeCount = items.filter((c) =>
      ["uae", "united arab emirates"].includes(c.country.trim().toLowerCase())
    ).length;
    const gccCount = Math.max(0, items.length - uaeCount);
    const repeatBuyers = items.filter((c) => c.totalOrders >= 2).length;
    const repeatRate =
      items.length > 0 ? Math.round((repeatBuyers / items.length) * 100) : 0;
    const dueCustomers = items.filter((c) => c.outstandingBalance > 0);
    const totalDue = dueCustomers.reduce(
      (sum, c) => sum + c.outstandingBalance,
      0
    );
    const totalSpend = items.reduce((sum, c) => sum + c.totalSpent, 0);
    const totalOrdersCount = items.reduce((sum, c) => sum + c.totalOrders, 0);

    return {
      uaeCount,
      gccCount,
      repeatBuyers,
      repeatRate,
      dueCount: dueCustomers.length,
      totalDue,
      totalSpend,
      totalOrdersCount,
    };
  }, [items]);

  const columns: ColumnDef<CustomerListItem>[] = [
    {
      key: "customer",
      header: "Customer",
      cell: (c) => (
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F3DBCE] text-xs font-semibold text-[#53443A]">
            {getInitials(c.fullName) || "CU"}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Link
                href={`/customers/${c.id}`}
                className="font-semibold text-foreground hover:text-[#543825] transition-colors truncate"
              >
                {c.fullName}
              </Link>
              {c.totalOrders >= 2 && (
                <span className="inline-flex items-center rounded-full bg-[#D8F6FE] px-2 py-0.5 text-[10px] font-semibold text-[#18343B]">
                  Repeat
                </span>
              )}
            </div>
            <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {c.customerCode ?? "—"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      cell: (c) => (
        <div className="text-xs space-y-0.5">
          <p className="font-mono text-foreground tabular-nums">{c.phone}</p>
          {c.email && (
            <p className="text-muted-foreground truncate max-w-[200px]">
              {c.email}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      cell: (c) => (
        <div className="text-xs space-y-1">
          <Badge variant="secondary" className="text-[11px]">
            {c.country}
          </Badge>
          {c.city && (
            <p className="text-muted-foreground">
              {c.city}
              {c.area ? ` · ${c.area}` : ""}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "orders",
      header: "Orders",
      cell: (c) => (
        <div className="text-xs space-y-0.5">
          <p className="font-mono font-semibold text-foreground tabular-nums">
            {c.totalOrders} order{c.totalOrders === 1 ? "" : "s"}
          </p>
          <p className="text-muted-foreground whitespace-nowrap">
            {c.lastOrderDate
              ? `Last: ${formatDubaiDate(c.lastOrderDate)}`
              : "No orders"}
          </p>
        </div>
      ),
    },
    {
      key: "spending",
      header: "Total Spent",
      className: "text-right",
      cell: (c) => (
        <div className="flex flex-col items-end gap-1">
          <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
            {formatAED(c.totalSpent)}
          </p>
          {c.outstandingBalance > 0 ? (
            <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#78350F] tabular-nums">
              Due: {formatAED(c.outstandingBalance)}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#166534]">
              Settled
            </span>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Action",
      className: "text-right",
      cell: (c) => (
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-8 rounded-lg px-3 text-xs border-[#D4C3BB] hover:bg-[#FAF2EE]"
        >
          <Link href={`/customers/${c.id}`}>
            <User className="size-3.5 text-[#543825]" />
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
            <Users className="size-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-[22px] font-semibold tracking-tight text-foreground">
                Customers
              </h1>
              <span className="rounded-full bg-[#F5ECE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#50453E]">
                UAE &amp; GCC CRM
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {total} customer{total === 1 ? "" : "s"} · Independent UAE &amp;
              GCC CRM directory.
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => setAddOpen(true)}
          className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
        >
          <UserPlus className="size-4 shrink-0" />
          <span>Add Customer</span>
        </Button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Total Customers</span>
              <Users className="size-3.5 sm:size-4 shrink-0 text-[#543825]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-semibold tabular-nums text-foreground">
              {total}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {stats.uaeCount} UAE · {stats.gccCount} GCC
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Repeat Buyers</span>
              <Sparkles className="size-3.5 sm:size-4 shrink-0 text-[#264349]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-semibold tabular-nums text-foreground">
              {stats.repeatBuyers}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {stats.repeatRate}% repeat rate
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Outstanding Due</span>
              <Wallet className="size-3.5 sm:size-4 shrink-0 text-[#B45309]" />
            </div>
            <p className="font-mono text-[14px] sm:text-xl lg:text-2xl font-semibold tabular-nums tracking-tight text-[#B45309] whitespace-nowrap">
              {formatAED(stats.totalDue)}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {stats.dueCount} with balance due
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Customer Spend</span>
              <Banknote className="size-3.5 sm:size-4 shrink-0 text-[#15803D]" />
            </div>
            <p className="font-mono text-[14px] sm:text-xl lg:text-2xl font-semibold tabular-nums tracking-tight text-foreground whitespace-nowrap">
              {formatAED(stats.totalSpend)}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              Across {stats.totalOrdersCount} order
              {stats.totalOrdersCount === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px] sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name, phone, or email..."
            className="pl-9 rounded-lg h-10"
          />
        </div>

        <FilterSheet
          title="Filter Customers"
          activeCount={(country !== "all" ? 1 : 0) + (dueOnly ? 1 : 0)}
          onReset={() => {
            setCountry("all");
            setDueOnly(false);
            setPage(1);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="m-country">Country</Label>
            <Select
              id="m-country"
              value={country}
              onChange={(e) => {
                setPage(1);
                setCountry(e.target.value);
              }}
            >
              <option value="all">All Countries</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
        </FilterSheet>

        <div className="hidden md:block">
          <Select
            aria-label="Filter by country"
            value={country}
            onChange={(e) => {
              setPage(1);
              setCountry(e.target.value);
            }}
            wrapperClassName="w-44"
            className="rounded-lg h-10"
          >
            <option value="all">All Countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setDueOnly((v) => !v)}
          className={cn(
            "h-10 rounded-lg px-3 text-xs gap-1.5 ml-auto",
            dueOnly
              ? "border-[#B45309] bg-[#FEF3C7] text-[#78350F] hover:bg-[#fde68a]"
              : "border-[#D4C3BB]"
          )}
        >
          <Wallet className="size-3.5" />
          <span>Balance Due Only</span>
        </Button>
      </div>

      {/* Responsive Table (Desktop) & Cards (Mobile) */}
      <div className={loading ? "opacity-70 transition-opacity" : ""}>
        <ResponsiveDataView
          data={displayedItems}
          keyExtractor={(c) => c.id}
          columns={columns}
          emptyState={
            <EmptyState
              icon={Users}
              title={
                search || country !== "all" || dueOnly
                  ? "No Matching Customers"
                  : "No Customers Yet"
              }
              description={
                search || country !== "all" || dueOnly
                  ? "Try clearing your search or filters."
                  : "Add your first UAE or GCC customer to start building independent CRM profiles."
              }
              action={
                <Button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="bg-[#543825] text-white hover:bg-[#6E4F3A]"
                >
                  <UserPlus className="size-4" />
                  <span>Add Customer</span>
                </Button>
              }
            />
          }
          renderMobileCard={(c) => (
            <Link href={`/customers/${c.id}`} className="block">
              <Card className="border-[#D4C3BB] transition-colors hover:border-[#543825]/40">
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F3DBCE] text-xs font-semibold text-[#53443A]">
                        {getInitials(c.fullName) || "CU"}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {c.fullName}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {c.customerCode ?? "—"}
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary">{c.country}</Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1 font-mono">
                      <Phone className="size-3" />
                      {c.phone}
                    </span>
                    {c.city && (
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3" />
                        {c.city}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                    <span className="text-muted-foreground">
                      {c.totalOrders} order{c.totalOrders === 1 ? "" : "s"}
                    </span>
                    <div className="flex items-center gap-2">
                      {c.outstandingBalance > 0 && (
                        <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#78350F]">
                          Due: {formatAED(c.outstandingBalance)}
                        </span>
                      )}
                      <span className="font-mono font-semibold text-foreground">
                        {formatAED(c.totalSpent)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}
        />
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={(p) => setPage(p)}
      />

      <CustomerFormSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        onSuccess={() => {
          fetchCustomers({ q: search, c: country, p: 1 });
          router.refresh();
        }}
      />
    </div>
  );
}
