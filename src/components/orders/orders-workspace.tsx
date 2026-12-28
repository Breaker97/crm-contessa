"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Clock,
  Crown,
  Eye,
  Flame,
  Globe,
  MessageSquare,
  Plus,
  Search,
  ShoppingBag,
  Store,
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

function renderSourceBadge(source: string) {
  switch (source) {
    case "WHATSAPP":
      return (
        <Badge variant="secondary" className="gap-1.5">
          <MessageSquare className="size-3 text-emerald-700" />
          <span>WhatsApp</span>
        </Badge>
      );
    case "INSTAGRAM":
      return (
        <Badge variant="secondary" className="gap-1.5">
          <Camera className="size-3 text-pink-600" />
          <span>Instagram</span>
        </Badge>
      );
    case "WEBSITE":
      return (
        <Badge variant="secondary" className="gap-1.5">
          <Globe className="size-3 text-sky-600" />
          <span>Website</span>
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary" className="gap-1.5">
          <Store className="size-3 text-brand-gold-deep" />
          <span>{source === "POPUP_EVENT" ? "Pop-up" : "Atelier"}</span>
        </Badge>
      );
  }
}

export function OrdersWorkspace({
  initialItems,
  initialTotal,
}: {
  initialItems: OrderListItem[];
  initialTotal: number;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<OrderListItem[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [source, setSource] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(
    Math.max(1, Math.ceil(initialTotal / 20))
  );
  const [createOpen, setCreateOpen] = React.useState(false);

  const fetchOrders = React.useCallback(
    async (opts?: { q?: string; st?: string; src?: string; p?: number }) => {
      const params = new URLSearchParams({
        search: opts?.q ?? search,
        status: opts?.st ?? status,
        source: opts?.src ?? source,
        page: String(opts?.p ?? page),
        pageSize: "20",
      });
      const res = await fetch(`/api/orders?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      }
    },
    [search, status, source, page]
  );

  const didMountRef = React.useRef(false);
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetchOrders({ q: search, st: status, src: source, p: page });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, status, source, page, fetchOrders]);

  const columns: ColumnDef<OrderListItem>[] = [
    {
      key: "orderNumber",
      header: "Order",
      cell: (o) => {
        const countdown = getDeliveryCountdown(o.expectedDeliveryDate);
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/orders/${o.id}`}
                className="font-mono text-xs font-semibold text-foreground hover:text-brand-gold-deep"
              >
                {o.orderNumber}
              </Link>
              {o.isUrgent && (
                <Badge variant="danger" className="gap-1">
                  <Flame className="size-3" />
                  <span>URGENT</span>
                </Badge>
              )}
              {o.customLabel && (
                <Badge variant="gold" className="gap-1">
                  {o.customLabel.toLowerCase() === "vip" ? (
                    <Crown className="size-3" />
                  ) : (
                    <Tag className="size-3" />
                  )}
                  <span>{o.customLabel}</span>
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>{formatDubaiDate(o.orderedAt)}</span>
              {countdown && (
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    countdown.isUrgentSoon ? "text-amber-700" : ""
                  }`}
                >
                  <span>·</span>
                  <Clock className="size-3" />
                  <span>{countdown.label}</span>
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
        <div>
          <p className="font-medium text-foreground">{o.customerName}</p>
          <p className="text-xs text-muted-foreground">
            {o.emirate} · {o.customerPhone}
          </p>
        </div>
      ),
    },
    {
      key: "items",
      header: "Items",
      cell: (o) => (
        <span className="text-xs text-muted-foreground line-clamp-1 max-w-xs">
          {o.itemsPreview}
        </span>
      ),
    },
    {
      key: "source",
      header: "Source",
      cell: (o) => renderSourceBadge(o.source),
    },
    {
      key: "status",
      header: "Status",
      cell: (o) => (
        <StatusBadge status={mapStatus(o.status)} label={o.status} />
      ),
    },
    {
      key: "total",
      header: "Total",
      className: "text-right",
      cell: (o) => (
        <div className="space-y-0.5 text-right">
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description={`${total} order${total === 1 ? "" : "s"} · Contessa Collection`}
        actions={
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            <span>New Order</span>
          </Button>
        }
      />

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
            placeholder="Search order #, customer, phone..."
            className="pl-9"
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
              <option value="DRAFT">Drafts (Unpaid Links)</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PROCESSING">Processing</option>
              <option value="TAILORING">Tailoring</option>
              <option value="READY_TO_SHIP">Ready to Ship</option>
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
              <option value="DIRECT">Direct</option>
              <option value="WEBSITE">Website</option>
              <option value="POPUP_EVENT">Pop-up Event</option>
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
            <option value="DRAFT">Drafts (Unpaid Links)</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PROCESSING">Processing</option>
            <option value="TAILORING">Tailoring</option>
            <option value="READY_TO_SHIP">Ready to Ship</option>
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
            <option value="DIRECT">Direct</option>
            <option value="WEBSITE">Website</option>
            <option value="POPUP_EVENT">Pop-up Event</option>
          </Select>
        </div>
      </div>

      <ResponsiveDataView
        data={items}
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
          const countdown = getDeliveryCountdown(o.expectedDeliveryDate);
          return (
            <Link href={`/orders/${o.id}`} className="block">
              <Card
                className={`transition-colors hover:border-brand-gold/50 ${
                  o.isUrgent ? "border-rose-300 bg-rose-50/20" : ""
                }`}
              >
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-mono text-xs font-semibold text-foreground">
                          {o.orderNumber}
                        </p>
                        {o.isUrgent && <Badge variant="danger">URGENT</Badge>}
                        {o.customLabel && (
                          <Badge variant="gold">{o.customLabel}</Badge>
                        )}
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
