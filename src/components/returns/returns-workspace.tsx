"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Repeat, RotateCcw, Search, XCircle } from "lucide-react";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/crm/page-header";
import { StatCard } from "@/components/crm/stat-card";
import { EmptyState } from "@/components/crm/empty-state";
import { StatusBadge, type StatusTone } from "@/components/crm/status-badge";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { CreateReturnExchangeSheet } from "@/components/returns/create-return-exchange-sheet";

interface ReturnRow {
  id: string;
  returnNumber: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  status: string;
  reason: string;
  itemsSummary: string;
  requestedAt: string;
}

interface ExchangeRow {
  id: string;
  exchangeNumber: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  status: string;
  reason: string;
  customPrice: number;
  deliveryCharge: number;
  itemsSummary: string;
  requestedAt: string;
}

interface CancellationRow {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  reason: string;
  cancelledAt: string;
}

function mapTone(status: string): StatusTone {
  switch (status) {
    case "REFUNDED":
    case "COMPLETED":
      return "completed";
    case "APPROVED":
    case "SHIPPED":
    case "IN_PRODUCTION":
      return "processing";
    case "REJECTED":
      return "cancelled";
    default:
      return "pending";
  }
}

export function ReturnsWorkspace({
  initialReturns,
  initialExchanges,
  initialCancellations,
  initialSummary,
}: {
  initialReturns: ReturnRow[];
  initialExchanges: ExchangeRow[];
  initialCancellations: CancellationRow[];
  initialSummary: {
    openReturns: number;
    openExchanges: number;
    totalCancellations: number;
  };
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [tab, setTab] = React.useState<"returns" | "exchanges" | "cancellations">(
    "returns"
  );
  const [search, setSearch] = React.useState("");
  const [returns, setReturns] = React.useState(initialReturns);
  const [exchanges, setExchanges] = React.useState(initialExchanges);
  const [cancellations, setCancellations] = React.useState(
    initialCancellations
  );
  const [summary, setSummary] = React.useState(initialSummary);
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const fetchAll = React.useCallback(async (q: string) => {
    const res = await fetch(
      `/api/returns?search=${encodeURIComponent(q.trim())}`
    );
    const data = await res.json();
    if (res.ok) {
      setReturns(data.returns ?? []);
      setExchanges(data.exchanges ?? []);
      setCancellations(data.cancellations ?? []);
      if (data.summary) setSummary(data.summary);
    }
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      fetchAll(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, fetchAll]);

  async function updateStatus(
    type: "return" | "exchange",
    id: string,
    status: string
  ) {
    const res = await fetch(`/api/returns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, status }),
    });
    if (res.ok) {
      toast({
        tone: "success",
        title: "Status Updated",
        description: `Updated to ${status}.`,
      });
      fetchAll(search);
      router.refresh();
    }
  }

  const returnCols: ColumnDef<ReturnRow>[] = [
    {
      key: "num",
      header: "Return #",
      cell: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-foreground">
            {r.returnNumber}
          </p>
          <Link
            href={`/orders/${r.orderId}`}
            className="text-xs text-muted-foreground hover:text-brand-gold-deep"
          >
            {r.orderNumber} · {r.customerName}
          </Link>
        </div>
      ),
    },
    {
      key: "items",
      header: "Items & Reason",
      cell: (r) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{r.itemsSummary}</p>
          <p className="text-muted-foreground">{r.reason}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusBadge status={mapTone(r.status)} label={r.status} />,
    },
    {
      key: "update",
      header: "Update",
      className: "text-right",
      cell: (r) => (
        <Select
          value={r.status}
          onChange={(e) => updateStatus("return", r.id, e.target.value)}
          wrapperClassName="w-36 ml-auto"
        >
          <option value="REQUESTED">REQUESTED</option>
          <option value="APPROVED">APPROVED</option>
          <option value="RECEIVED">RECEIVED</option>
          <option value="INSPECTED">INSPECTED</option>
          <option value="REFUNDED">REFUNDED</option>
          <option value="REJECTED">REJECTED</option>
        </Select>
      ),
    },
  ];

  const exchangeCols: ColumnDef<ExchangeRow>[] = [
    {
      key: "num",
      header: "Exchange #",
      cell: (e) => (
        <div>
          <p className="font-mono text-xs font-semibold text-foreground">
            {e.exchangeNumber}
          </p>
          <Link
            href={`/orders/${e.orderId}`}
            className="text-xs text-muted-foreground hover:text-brand-gold-deep"
          >
            {e.orderNumber} · {e.customerName}
          </Link>
        </div>
      ),
    },
    {
      key: "items",
      header: "Requested Change",
      cell: (e) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{e.itemsSummary}</p>
          <p className="text-muted-foreground">{e.reason}</p>
          {(e.customPrice > 0 || e.deliveryCharge > 0) && (
            <p className="text-[11px] font-medium text-brand-gold-deep mt-0.5">
              {[
                e.customPrice > 0
                  ? `Custom: ${formatAED(e.customPrice)}`
                  : null,
                e.deliveryCharge > 0
                  ? `Delivery: ${formatAED(e.deliveryCharge)}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (e) => <StatusBadge status={mapTone(e.status)} label={e.status} />,
    },
    {
      key: "update",
      header: "Update",
      className: "text-right",
      cell: (e) => (
        <Select
          value={e.status}
          onChange={(ev) => updateStatus("exchange", e.id, ev.target.value)}
          wrapperClassName="w-40 ml-auto"
        >
          <option value="REQUESTED">REQUESTED</option>
          <option value="APPROVED">APPROVED</option>
          <option value="IN_PRODUCTION">IN PRODUCTION</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="REJECTED">REJECTED</option>
        </Select>
      ),
    },
  ];

  const cancelCols: ColumnDef<CancellationRow>[] = [
    {
      key: "order",
      header: "Order",
      cell: (c) => (
        <Link
          href={`/orders/${c.orderId}`}
          className="font-mono text-xs font-semibold text-foreground hover:text-brand-gold-deep"
        >
          {c.orderNumber}
        </Link>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (c) => <span>{c.customerName}</span>,
    },
    {
      key: "reason",
      header: "Reason",
      cell: (c) => (
        <span className="text-xs text-muted-foreground">{c.reason}</span>
      ),
    },
    {
      key: "date",
      header: "Cancelled",
      cell: (c) => (
        <span className="text-xs text-muted-foreground">
          {formatDubaiDate(c.cancelledAt)}
        </span>
      ),
    },
    {
      key: "total",
      header: "Order Total",
      className: "text-right",
      cell: (c) => (
        <span className="font-mono font-semibold">
          {formatAED(c.totalAmount)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Returns & Exchanges"
        description="Manage garment returns, size exchanges, alterations, and cancellations."
        actions={
          <Button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
          >
            <Plus className="size-4 shrink-0" />
            <span>New Return / Exchange</span>
          </Button>
        }
      />

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <StatCard
          title="Returns"
          value={String(summary.openReturns)}
          icon={RotateCcw}
        />
        <StatCard
          title="Exchanges"
          value={String(summary.openExchanges)}
          icon={Repeat}
          accent
        />
        <StatCard
          title="Cancelled"
          value={String(summary.totalCancellations)}
          icon={XCircle}
        />
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {(
            [
              { key: "returns", label: `Returns (${returns.length})` },
              { key: "exchanges", label: `Exchanges (${exchanges.length})` },
              {
                key: "cancellations",
                label: `Cancellations (${cancellations.length})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                tab === t.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search #, order, customer..."
            className="pl-9"
          />
        </div>
      </div>

      {tab === "returns" && (
        <ResponsiveDataView
          data={returns}
          keyExtractor={(r) => r.id}
          columns={returnCols}
          emptyState={
            <EmptyState
              icon={RotateCcw}
              title="No Return Requests"
              description="Log return requests for inspections and refunds."
            />
          }
          renderMobileCard={(r) => (
            <Card>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-xs font-semibold">
                      {r.returnNumber}
                    </p>
                    <p className="text-sm font-semibold">{r.customerName}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.itemsSummary}
                    </p>
                  </div>
                  <StatusBadge status={mapTone(r.status)} label={r.status} />
                </div>
                <Select
                  value={r.status}
                  onChange={(e) => updateStatus("return", r.id, e.target.value)}
                >
                  <option value="REQUESTED">REQUESTED</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="RECEIVED">RECEIVED</option>
                  <option value="INSPECTED">INSPECTED</option>
                  <option value="REFUNDED">REFUNDED</option>
                  <option value="REJECTED">REJECTED</option>
                </Select>
              </CardContent>
            </Card>
          )}
        />
      )}

      {tab === "exchanges" && (
        <ResponsiveDataView
          data={exchanges}
          keyExtractor={(e) => e.id}
          columns={exchangeCols}
          emptyState={
            <EmptyState
              icon={Repeat}
              title="No Exchange Requests"
              description="Track size exchanges and alterations here."
            />
          }
          renderMobileCard={(e) => (
            <Card>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-xs font-semibold">
                      {e.exchangeNumber}
                    </p>
                    <p className="text-sm font-semibold">{e.customerName}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.itemsSummary}
                    </p>
                  </div>
                  <StatusBadge status={mapTone(e.status)} label={e.status} />
                </div>
                <Select
                  value={e.status}
                  onChange={(ev) =>
                    updateStatus("exchange", e.id, ev.target.value)
                  }
                >
                  <option value="REQUESTED">REQUESTED</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="IN_PRODUCTION">IN PRODUCTION</option>
                  <option value="SHIPPED">SHIPPED</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="REJECTED">REJECTED</option>
                </Select>
              </CardContent>
            </Card>
          )}
        />
      )}

      {tab === "cancellations" && (
        <ResponsiveDataView
          data={cancellations}
          keyExtractor={(c) => c.id}
          columns={cancelCols}
          emptyState={
            <EmptyState
              icon={XCircle}
              title="No Cancelled Orders"
              description="Orders marked as CANCELLED automatically appear here with their cancellation reason."
            />
          }
          renderMobileCard={(c) => (
            <Card>
              <CardContent className="p-4 space-y-1.5">
                <div className="flex justify-between">
                  <Link
                    href={`/orders/${c.orderId}`}
                    className="font-mono text-xs font-semibold"
                  >
                    {c.orderNumber}
                  </Link>
                  <span className="font-mono text-sm font-semibold">
                    {formatAED(c.totalAmount)}
                  </span>
                </div>
                <p className="text-sm font-medium">{c.customerName}</p>
                <p className="text-xs text-muted-foreground">{c.reason}</p>
              </CardContent>
            </Card>
          )}
        />
      )}

      <CreateReturnExchangeSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        defaultType={tab === "exchanges" ? "exchange" : "return"}
        onSuccess={() => {
          fetchAll(search);
          router.refresh();
        }}
      />
    </div>
  );
}
