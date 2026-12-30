"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  CreditCard,
  Plus,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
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
import { RecordPaymentSheet } from "@/components/payments/record-payment-sheet";
import { IssueRefundSheet } from "@/components/payments/issue-refund-sheet";

export interface PaymentListItem {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  method: string;
  status: string;
  amount: number;
  currency: string;
  reference: string | null;
  paidAt: string | null;
  createdAt: string;
}

function mapPaymentStatus(status: string): StatusTone {
  switch (status) {
    case "PAID":
      return "paid";
    case "FAILED":
      return "cancelled";
    case "REFUNDED":
    case "PARTIALLY_REFUNDED":
      return "refunded";
    default:
      return "pending";
  }
}

export function PaymentsWorkspace({
  initialItems,
  initialTotal,
  initialSummary,
}: {
  initialItems: PaymentListItem[];
  initialTotal: number;
  initialSummary: {
    totalCollectedAed: number;
    totalRefundedAed: number;
    pendingOrdersCount: number;
  };
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<PaymentListItem[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [summary, setSummary] = React.useState(initialSummary);
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [method, setMethod] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(
    Math.max(1, Math.ceil(initialTotal / 20))
  );
  const [recordOpen, setRecordOpen] = React.useState(false);
  const [refundOpen, setRefundOpen] = React.useState(false);

  const fetchPayments = React.useCallback(
    async (opts?: { q?: string; st?: string; m?: string; p?: number }) => {
      const params = new URLSearchParams({
        search: opts?.q ?? search,
        status: opts?.st ?? status,
        method: opts?.m ?? method,
        page: String(opts?.p ?? page),
        pageSize: "20",
      });
      const res = await fetch(`/api/payments?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        if (data.summary) setSummary(data.summary);
      }
    },
    [search, status, method, page]
  );

  React.useEffect(() => {
    const timer = setTimeout(() => {
      fetchPayments({ q: search, st: status, m: method, p: page });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, status, method, page, fetchPayments]);

  const columns: ColumnDef<PaymentListItem>[] = [
    {
      key: "order",
      header: "Order",
      cell: (p) => (
        <div>
          <Link
            href={`/orders/${p.orderId}`}
            className="font-mono text-xs font-semibold text-foreground hover:text-brand-gold-deep"
          >
            {p.orderNumber}
          </Link>
          <p className="text-xs text-muted-foreground">
            {formatDubaiDate(p.paidAt ?? p.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (p) => (
        <Link
          href={`/customers/${p.customerId}`}
          className="font-medium text-foreground hover:text-brand-gold-deep"
        >
          {p.customerName}
        </Link>
      ),
    },
    {
      key: "method",
      header: "Method",
      cell: (p) => <Badge variant="secondary">{p.method}</Badge>,
    },
    {
      key: "reference",
      header: "Reference",
      cell: (p) => (
        <span className="font-mono text-xs text-muted-foreground">
          {p.reference ?? "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (p) => (
        <StatusBadge status={mapPaymentStatus(p.status)} label={p.status} />
      ),
    },
    {
      key: "amount",
      header: "Amount",
      className: "text-right",
      cell: (p) => (
        <span className="font-mono font-semibold text-foreground">
          {formatAED(p.amount)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        description={`${total} payment record${total === 1 ? "" : "s"} · COD, Bank Transfers, Payment Links & Refunds.`}
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRefundOpen(true)}
              className="h-10 w-full justify-center text-xs sm:w-auto sm:text-sm"
            >
              <RotateCcw className="size-4 shrink-0" />
              <span className="truncate">Issue Refund</span>
            </Button>
            <Button
              type="button"
              onClick={() => setRecordOpen(true)}
              className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
            >
              <Plus className="size-4 shrink-0" />
              <span className="truncate">Record Payment</span>
            </Button>
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        <div className="col-span-2 sm:col-span-1">
          <StatCard
            title="Collected (AED)"
            value={formatAED(summary.totalCollectedAed)}
            icon={Wallet}
            accent
          />
        </div>
        <StatCard
          title="Balance Due"
          value={String(summary.pendingOrdersCount)}
          icon={Clock}
        />
        <StatCard
          title="Total Refunded"
          value={formatAED(summary.totalRefundedAed)}
          icon={RotateCcw}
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
            placeholder="Search order #, customer, reference..."
            className="pl-9"
          />
        </div>

        <FilterSheet
          title="Filter Payments"
          activeCount={(status !== "all" ? 1 : 0) + (method !== "all" ? 1 : 0)}
          onReset={() => {
            setStatus("all");
            setMethod("all");
            setPage(1);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="m-pay-st">Status</Label>
            <Select
              id="m-pay-st"
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-pay-m">Method</Label>
            <Select
              id="m-pay-m"
              value={method}
              onChange={(e) => {
                setPage(1);
                setMethod(e.target.value);
              }}
            >
              <option value="all">All Methods</option>
              <option value="COD">COD</option>
              <option value="PAYMENT_LINK">Payment Link</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CARD">Card</option>
              <option value="CASH">Cash</option>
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
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
          </Select>

          <Select
            aria-label="Filter by method"
            value={method}
            onChange={(e) => {
              setPage(1);
              setMethod(e.target.value);
            }}
            wrapperClassName="w-40"
          >
            <option value="all">All Methods</option>
            <option value="COD">COD</option>
            <option value="PAYMENT_LINK">Payment Link</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CARD">Card</option>
            <option value="CASH">Cash</option>
          </Select>
        </div>
      </div>

      <ResponsiveDataView
        data={items}
        keyExtractor={(p) => p.id}
        columns={columns}
        emptyState={
          <EmptyState
            icon={CreditCard}
            title="No Payments Recorded Yet"
            description="Record COD settlements, bank transfers, or payment links against your orders."
            action={
              <Button type="button" onClick={() => setRecordOpen(true)}>
                <Plus className="size-4" />
                <span>Record Payment</span>
              </Button>
            }
          />
        }
        renderMobileCard={(p) => (
          <Link href={`/orders/${p.orderId}`} className="block">
            <Card>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-semibold text-foreground">
                      {p.orderNumber}
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {p.customerName}
                    </p>
                  </div>
                  <StatusBadge
                    status={mapPaymentStatus(p.status)}
                    label={p.status}
                  />
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                  <span className="text-muted-foreground">
                    {p.method} · {formatDubaiDate(p.paidAt ?? p.createdAt)}
                  </span>
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {formatAED(p.amount)}
                  </span>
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

      <RecordPaymentSheet
        open={recordOpen}
        onOpenChange={setRecordOpen}
        onSuccess={() => {
          fetchPayments({ q: search, st: status, m: method, p: 1 });
          router.refresh();
        }}
      />

      <IssueRefundSheet
        open={refundOpen}
        onOpenChange={setRefundOpen}
        onSuccess={() => {
          fetchPayments({ q: search, st: status, m: method, p: 1 });
          router.refresh();
        }}
      />
    </div>
  );
}
