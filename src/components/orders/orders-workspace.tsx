"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Banknote,
  Clock,
  Crown,
  Eye,
  Flame,
  Plus,
  Search,
  ShoppingBag,
  Tag,
} from "lucide-react";
import { formatAED, formatDubaiDate, getDeliveryCountdown } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/crm/page-header";
import { EmptyState } from "@/components/crm/empty-state";
import { FilterSheet } from "@/components/crm/filter-sheet";
import { Pagination } from "@/components/crm/pagination";
import { StatusBadge, type StatusTone } from "@/components/crm/status-badge";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { CreateOrderSheet } from "@/components/orders/create-order-sheet";

export interface OrderListItem {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  emirate: string;
  status: string;
  paymentStatus: string;
  source: string;
  totalAmount: number;
  currency: string;
  isUrgent: boolean;
  expectedDeliveryDate: string | null;
  customLabel: string | null;
  itemsCount: number;
  itemsPreview: string;
  orderedAt: string;
}

function mapStatus(status: string): StatusTone {
  switch (status) {
    case "DELIVERED":
      return "delivered";
    case "SHIPPED":
    case "READY_TO_SHIP":
      return "shipped";
    case "TAILORING":
      return "tailoring";
    case "PROCESSING":
    case "CONFIRMED":
      return "processing";
    case "CANCELLED":
      return "cancelled";
    default:
      return "pending";
  }
}

export interface OrderListStats {
  confirmedCount: number;
  draftCount: number;
  urgentCount: number;
  nextDueDate: string | null;
  awaitingCount: number;
  awaitingVolume: number;
  totalVolume: number;
  totalGarments: number;
}

export function OrdersWorkspace({
  initialItems,
  initialTotal,
  initialStats,
}: {
  initialItems: OrderListItem[];
  initialTotal: number;
  initialStats?: OrderListStats;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<OrderListItem[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [serverStats, setServerStats] = React.useState<OrderListStats | null>(
    initialStats ?? null
  );
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [source, setSource] = React.useState("all");
  const [urgentOnly, setUrgentOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(
    Math.max(1, Math.ceil(initialTotal / 20))
  );
  const [createOpen, setCreateOpen] = React.useState(false);

  const fetchOrders = React.useCallback(
    async (opts?: {
      q?: string;
      st?: string;
      src?: string;
      urg?: boolean;
      p?: number;
    }) => {
      const params = new URLSearchParams({
        search: opts?.q ?? search,
        status: opts?.st ?? status,
        source: opts?.src ?? source,
        urgentOnly: String(opts?.urg ?? urgentOnly),
        page: String(opts?.p ?? page),
        pageSize: "20",
      });
      const res = await fetch(`/api/orders?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        if (data.stats) setServerStats(data.stats);
      }
    },
    [search, status, source, urgentOnly, page]
  );

  const didMountRef = React.useRef(false);
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetchOrders({
        q: search,
        st: status,
        src: source,
        urg: urgentOnly,
        p: page,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, status, source, urgentOnly, page, fetchOrders]);

  const columns: ColumnDef<OrderListItem>[] = [
    {
      key: "orderNumber",
      header: "Order",
      cell: (o) => {
        const isClosedOrder =
          o.status === "SHIPPED" ||
          o.status === "DELIVERED" ||
          o.status === "CANCELLED";
        const countdown = isClosedOrder
          ? null
          : getDeliveryCountdown(o.expectedDeliveryDate);
        const isTopUrgent =
          !isClosedOrder && o.customLabel?.trim().toLowerCase() === "top urgent";
        const showUrgentBadge = !isClosedOrder && o.isUrgent && !isTopUrgent;
        const otherLabel =
          o.customLabel?.trim().toLowerCase() === "top urgent"
            ? null
            : o.customLabel;
        const dueDateFormatted = o.expectedDeliveryDate
          ? formatDubaiDate(o.expectedDeliveryDate).slice(0, 5)
          : null;

        return (
          <div className="space-y-1 whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <Link
                href={`/orders/${o.id}`}
                className="font-mono text-xs font-semibold text-foreground hover:text-brand-gold-deep"
              >
                {o.orderNumber}
              </Link>
              {isTopUrgent && (
                <Badge variant="danger" className="gap-1">
                  <Flame className="size-3" />
                  <span>Top Urgent</span>
                </Badge>
              )}
              {showUrgentBadge && (
                <Badge variant="danger" className="gap-1">
                  <Flame className="size-3" />
                  <span>URGENT</span>
                </Badge>
              )}
              {otherLabel && (
                <Badge variant="gold" className="gap-1">
                  {otherLabel.toLowerCase() === "vip" ? (
                    <Crown className="size-3" />
                  ) : (
                    <Tag className="size-3" />
                  )}
                  <span>{otherLabel}</span>
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>{formatDubaiDate(o.orderedAt)}</span>
              {countdown && (
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    countdown.isUrgentSoon ? "text-amber-700" : ""
                  }`}
                >
                  <span>·</span>
                  <Clock className="size-3" />
                  <span>
                    {dueDateFormatted
                      ? `Due ${dueDateFormatted} (${countdown.label})`
                      : countdown.label}
                  </span>
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "customer",
      header: "Customer",
      cell: (o) => (
        <div className="whitespace-nowrap">
          <p className="font-medium text-foreground">{o.customerName}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {o.customerPhone}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (o) => (
        <StatusBadge status={mapStatus(o.status)} label={o.status} />
      ),
    },
    {
      key: "items",
      header: "Items",
      cell: (o) => (
        <span className="text-xs text-muted-foreground line-clamp-1 max-w-[220px]">
          {o.itemsPreview}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      className: "text-right",
      cell: (o) => (
        <div className="space-y-0.5 text-right whitespace-nowrap">
          <p className="font-mono font-semibold text-foreground">
            {formatAED(o.totalAmount)}
          </p>
          <p
            className={`text-[10px] font-medium uppercase tracking-wide ${
              o.paymentStatus === "PAID"
                ? "text-emerald-700"
                : "text-muted-foreground"
            }`}
          >
            {o.paymentStatus}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (o) => (
        <Button asChild variant="outline" size="sm" className="h-8 px-3">
          <Link href={`/orders/${o.id}`}>
            <Eye className="size-3.5" />
            <span>View</span>
          </Link>
        </Button>
      ),
    },
  ];

  const displayedItems = items;

  const summaryStats = React.useMemo(() => {
    if (serverStats) {
      return {
        draftCount: serverStats.draftCount,
        confirmedCount: serverStats.confirmedCount,
        urgentCount: serverStats.urgentCount,
        nextDueLabel: serverStats.nextDueDate
          ? formatDubaiDate(serverStats.nextDueDate).slice(0, 5)
          : null,
        awaitingCount: serverStats.awaitingCount,
        awaitingVolume: serverStats.awaitingVolume,
        totalVolume: serverStats.totalVolume,
        totalGarments: serverStats.totalGarments,
      };
    }

    const draftCount = items.filter((o) => o.status === "DRAFT").length;
    const confirmedCount = items.filter((o) => o.status === "CONFIRMED").length;
    const urgentItems = items.filter((o) => {
      if (
        o.status === "SHIPPED" ||
        o.status === "DELIVERED" ||
        o.status === "CANCELLED"
      ) {
        return false;
      }
      const cd = getDeliveryCountdown(o.expectedDeliveryDate);
      return (
        o.isUrgent ||
        o.customLabel?.trim().toLowerCase() === "top urgent" ||
        Boolean(cd?.isUrgentSoon)
      );
    });
    const nextDue = urgentItems
      .map((o) => o.expectedDeliveryDate)
      .filter((d): d is string => Boolean(d))
      .sort()[0];
    const awaitingItems = items.filter(
      (o) => o.paymentStatus !== "PAID" && o.status !== "CANCELLED"
    );
    const awaitingVolume = awaitingItems.reduce(
      (sum, o) => sum + o.totalAmount,
      0
    );
    const totalVolume = items.reduce((sum, o) => sum + o.totalAmount, 0);
    const totalGarments = items.reduce((sum, o) => sum + o.itemsCount, 0);

    return {
      draftCount,
      confirmedCount,
      urgentCount: urgentItems.length,
      nextDueLabel: nextDue ? formatDubaiDate(nextDue).slice(0, 5) : null,
      awaitingCount: awaitingItems.length,
      awaitingVolume,
      totalVolume,
      totalGarments,
    };
  }, [items, serverStats]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manual Orders"
        description={`${total} manual order${total === 1 ? "" : "s"} · Contessa Collection`}
        actions={
          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="hidden bg-[#543825] text-white hover:bg-[#6E4F3A] sm:inline-flex"
          >
            <Plus className="size-4" />
            <span>New Order</span>
          </Button>
        }
      />

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Active Orders</span>
              <ShoppingBag className="size-3.5 sm:size-4 shrink-0 text-brand-gold-deep" />
            </div>
            <p className="text-lg sm:text-2xl font-bold tabular-nums text-foreground">
              {total}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {summaryStats.confirmedCount} confirmed · {summaryStats.draftCount}{" "}
              draft
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Urgent / Due Soon</span>
              <Flame className="size-3.5 sm:size-4 shrink-0 text-rose-600" />
            </div>
            <p className="text-lg sm:text-2xl font-bold tabular-nums text-rose-700">
              {summaryStats.urgentCount}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {summaryStats.nextDueLabel
                ? `Next due ${summaryStats.nextDueLabel}`
                : "No urgent deadlines"}
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Awaiting Payment</span>
              <Clock className="size-3.5 sm:size-4 shrink-0 text-amber-600" />
            </div>
            <p className="font-mono text-[14px] sm:text-xl lg:text-2xl font-bold tabular-nums tracking-tight text-foreground whitespace-nowrap">
              {formatAED(summaryStats.awaitingVolume)}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {summaryStats.awaitingCount} unpaid / partial
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card shadow-xs">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Collection Volume</span>
              <Banknote className="size-3.5 sm:size-4 shrink-0 text-emerald-700" />
            </div>
            <p className="font-mono text-[14px] sm:text-xl lg:text-2xl font-bold tabular-nums tracking-tight text-foreground whitespace-nowrap">
              {formatAED(summaryStats.totalVolume)}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {summaryStats.totalGarments} garments
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search order #, customer, phone..."
            className="pl-9 rounded-xl h-10"
          />
        </div>

        <FilterSheet
          title="Filter Orders"
          activeCount={(status !== "all" ? 1 : 0) + (source !== "all" ? 1 : 0)}
          onReset={() => {
            setStatus("all");
            setSource("all");
            setPage(1);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="m-ord-st">Status</Label>
            <Select
              id="m-ord-st"
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-ord-src">Source</Label>
            <Select
              id="m-ord-src"
              value={source}
              onChange={(e) => {
                setPage(1);
                setSource(e.target.value);
              }}
            >
              <option value="all">All Sources</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="INSTAGRAM">Instagram</option>
              <option value="DIRECT">Other</option>
            </Select>
          </div>
        </FilterSheet>

        <div className="hidden md:flex items-center gap-2">
          <Select
            aria-label="Filter by order status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            wrapperClassName="w-40"
          >
            <option value="all">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="SHIPPED">Shipped</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>

          <Select
            aria-label="Filter by order source"
            value={source}
            onChange={(e) => {
              setPage(1);
              setSource(e.target.value);
            }}
            wrapperClassName="w-36"
          >
            <option value="all">All Sources</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="INSTAGRAM">Instagram</option>
            <option value="DIRECT">Other</option>
          </Select>
        </div>

        <Button
          type="button"
          variant={urgentOnly ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setPage(1);
            setUrgentOnly((v) => !v);
          }}
          className={
            urgentOnly
              ? "h-10 rounded-xl bg-rose-700 text-white hover:bg-rose-800 ml-auto"
              : "h-10 rounded-xl ml-auto"
          }
        >
          <AlertCircle className="size-3.5" />
          <span>Urgent Only</span>
        </Button>
      </div>

      <ResponsiveDataView
        data={displayedItems}
        keyExtractor={(o) => o.id}
        columns={columns}
        emptyState={
          <EmptyState
            icon={ShoppingBag}
            title="No Orders Yet"
            description="Create your first standalone Contessa Collection order using 'New Order' or the '+' Quick Add button."
            action={
              <Button type="button" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                <span>Create First Order</span>
              </Button>
            }
          />
        }
        renderMobileCard={(o) => {
          const isClosedOrder =
            o.status === "SHIPPED" ||
            o.status === "DELIVERED" ||
            o.status === "CANCELLED";
          const countdown = isClosedOrder
            ? null
            : getDeliveryCountdown(o.expectedDeliveryDate);
          return (
            <Link href={`/orders/${o.id}`} className="block">
              <Card
                className={`transition-colors hover:border-brand-gold/50 ${
                  !isClosedOrder && o.isUrgent
                    ? "border-rose-300 bg-rose-50/20"
                    : ""
                }`}
              >
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-mono text-xs font-semibold text-foreground">
                          {o.orderNumber}
                        </p>
                        {!isClosedOrder && o.isUrgent && (
                          <Badge variant="danger">URGENT</Badge>
                        )}
                        {o.customLabel &&
                          !(
                            isClosedOrder &&
                            o.customLabel.trim().toLowerCase() === "top urgent"
                          ) && <Badge variant="gold">{o.customLabel}</Badge>}
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {o.customerName}
                      </p>
                    </div>
                    <StatusBadge status={mapStatus(o.status)} label={o.status} />
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-1">
                    {o.itemsPreview}
                  </p>

                  <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                    <span className="text-muted-foreground">
                      {o.emirate}
                      {countdown ? ` · ${countdown.label}` : ` · ${formatDubaiDate(o.orderedAt)}`}
                    </span>
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {formatAED(o.totalAmount)}
                    </span>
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

      <CreateOrderSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={(orderId) => {
          fetchOrders({ q: search, st: status, src: source, p: 1 });
          if (orderId) {
            router.push(`/orders/${orderId}`);
          } else {
            router.refresh();
          }
        }}
      />
    </div>
  );
}
