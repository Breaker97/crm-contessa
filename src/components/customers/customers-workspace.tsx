"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, MapPin, Phone, Plus, Search, Users } from "lucide-react";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/crm/page-header";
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

  React.useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers({ q: search, c: country, p: page });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, country, page, fetchCustomers]);

  const columns: ColumnDef<CustomerListItem>[] = [
    {
      key: "customer",
      header: "Customer",
      cell: (c) => (
        <div>
          <Link
            href={`/customers/${c.id}`}
            className="font-semibold text-foreground hover:text-brand-gold-deep transition-colors"
          >
            {c.fullName}
          </Link>
          <p className="font-mono text-xs text-muted-foreground">
            {c.customerCode ?? "—"}
          </p>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      cell: (c) => (
        <div className="text-xs">
          <p className="font-mono text-foreground">{c.phone}</p>
          {c.email && <p className="text-muted-foreground">{c.email}</p>}
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      cell: (c) => (
        <div className="text-xs">
          <Badge variant="secondary">{c.country}</Badge>
          {c.city && (
            <p className="mt-1 text-muted-foreground">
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
        <div className="text-xs">
          <p className="font-semibold text-foreground">{c.totalOrders}</p>
          <p className="text-muted-foreground">
            {c.lastOrderDate ? formatDubaiDate(c.lastOrderDate) : "No orders"}
          </p>
        </div>
      ),
    },
    {
      key: "spending",
      header: "Total Spent",
      className: "text-right",
      cell: (c) => (
        <div className="text-right">
          <p className="font-mono text-sm font-semibold text-foreground">
            {formatAED(c.totalSpent)}
          </p>
          {c.outstandingBalance > 0 && (
            <p className="font-mono text-xs text-amber-700">
              Due: {formatAED(c.outstandingBalance)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (c) => (
        <Button
          asChild
          variant="outline"
          size="sm"
          className="rounded-lg border-border/80 hover:border-brand-gold/50 hover:bg-accent/50"
        >
          <Link href={`/customers/${c.id}`}>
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
        title="Customers"
        description={`${total} customer${total === 1 ? "" : "s"} · Independent UAE & GCC CRM directory.`}
        actions={
          <Button type="button" onClick={() => setAddOpen(true)}>
            <Plus className="size-4" />
            <span>Add Customer</span>
          </Button>
        }
      />

      {/* Search & Country Filter */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name, phone, or email..."
            className="pl-9"
          />
        </div>

        <FilterSheet
          title="Filter Customers"
          activeCount={country !== "all" ? 1 : 0}
          onReset={() => {
            setCountry("all");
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
          >
            <option value="all">All Countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Responsive Table (Desktop) & Cards (Mobile) */}
      <div className={loading ? "opacity-70 transition-opacity" : ""}>
        <ResponsiveDataView
          data={items}
          keyExtractor={(c) => c.id}
          columns={columns}
          emptyState={
            <EmptyState
              icon={Users}
              title={
                search || country !== "all"
                  ? "No Matching Customers"
                  : "No Customers Yet"
              }
              description={
                search || country !== "all"
                  ? "Try clearing your search or country filter."
                  : "Add your first UAE or GCC customer to start building independent CRM profiles."
              }
              action={
                <Button type="button" onClick={() => setAddOpen(true)}>
                  <Plus className="size-4" />
                  <span>Add Customer</span>
                </Button>
              }
            />
          }
          renderMobileCard={(c) => (
            <Link href={`/customers/${c.id}`} className="block">
              <Card className="transition-colors hover:border-brand-gold/50">
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {c.fullName}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {c.customerCode ?? "—"}
                      </p>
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
                    <span className="font-mono font-semibold text-foreground">
                      {formatAED(c.totalSpent)}
                    </span>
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
