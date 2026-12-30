"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  Search,
  Truck,
} from "lucide-react";
import { formatDubaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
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
import { CreateDeliverySheet } from "@/components/shipping/create-delivery-sheet";

export interface DeliveryListItem {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  emirate: string;
  courierName: string;
  trackingNumber: string | null;
  awbUrl: string | null;
  status: string;
  shippingCost: number;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

function mapDeliveryStatus(status: string): StatusTone {
  switch (status) {
    case "DELIVERED":
      return "delivered";
    case "PICKED_UP":
    case "IN_TRANSIT":
    case "OUT_FOR_DELIVERY":
      return "shipped";
    case "FAILED":
    case "RETURNED":
      return "cancelled";
    default:
      return "pending";
  }
}

export function ShippingWorkspace({
  initialItems,
  initialTotal,
  initialCouriers,
  initialSummary,
}: {
  initialItems: DeliveryListItem[];
  initialTotal: number;
  initialCouriers: string[];
  initialSummary: {
    pendingCount: number;
    inTransitCount: number;
    deliveredCount: number;
  };
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [items, setItems] = React.useState<DeliveryListItem[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [couriers, setCouriers] = React.useState<string[]>(initialCouriers);
  const [summary, setSummary] = React.useState(initialSummary);

  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [courier, setCourier] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(
    Math.max(1, Math.ceil(initialTotal / 20))
  );
  const [createOpen, setCreateOpen] = React.useState(false);

  const fetchDeliveries = React.useCallback(
    async (opts?: { q?: string; st?: string; c?: string; p?: number }) => {
      const params = new URLSearchParams({
        search: opts?.q ?? search,
        status: opts?.st ?? status,
        courier: opts?.c ?? courier,
        page: String(opts?.p ?? page),
        pageSize: "20",
      });
      const res = await fetch(`/api/shipping?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        if (Array.isArray(data.couriers)) setCouriers(data.couriers);
        if (data.summary) setSummary(data.summary);
      }
    },
    [search, status, courier, page]
  );

  React.useEffect(() => {
    const timer = setTimeout(() => {
      fetchDeliveries({ q: search, st: status, c: courier, p: page });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, status, courier, page, fetchDeliveries]);

  async function handleStatusUpdate(id: string, nextStatus: string) {
    const res = await fetch(`/api/shipping/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast({
        tone: "success",
        title: "Shipment Updated",
        description: `Status changed to ${nextStatus}.`,
      });
      fetchDeliveries({ q: search, st: status, c: courier, p: page });
      router.refresh();
    }
  }

  const columns: ColumnDef<DeliveryListItem>[] = [
    {
      key: "order",
      header: "Order",
      cell: (d) => (
        <div>
          <Link
            href={`/orders/${d.orderId}`}
            className="font-mono text-xs font-semibold text-foreground hover:text-brand-gold-deep"
          >
            {d.orderNumber}
          </Link>
          <p className="text-xs text-muted-foreground">
            {d.customerName} · {d.emirate}
          </p>
        </div>
      ),
    },
    {
      key: "courier",
      header: "Courier & AWB",
      cell: (d) => (
        <div>
          <Badge variant="secondary">{d.courierName}</Badge>
          <div className="mt-1 flex items-center gap-1.5 text-xs">
            <span className="font-mono text-muted-foreground">
              {d.trackingNumber ?? "No tracking #"}
            </span>
            {d.awbUrl && (
              <a
                href={d.awbUrl}
                target="_blank"
                rel="noreferrer"
                className="text-brand-gold-deep hover:underline"
              >
                <ExternalLink className="size-3" />
              </a>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (d) => (
        <StatusBadge status={mapDeliveryStatus(d.status)} label={d.status} />
      ),
    },
    {
      key: "date",
      header: "Updated",
      cell: (d) => (
        <span className="text-xs text-muted-foreground">
          {formatDubaiDate(d.deliveredAt ?? d.dispatchedAt ?? d.createdAt)}
        </span>
      ),
    },
    {
      key: "update",
      header: "Update Status",
      className: "text-right",
      cell: (d) => (
        <Select
          aria-label={`Update status for ${d.orderNumber}`}
          value={d.status}
          onChange={(e) => handleStatusUpdate(d.id, e.target.value)}
          wrapperClassName="w-40 ml-auto"
        >
          <option value="PENDING">PENDING</option>
          <option value="LABEL_CREATED">LABEL CREATED</option>
          <option value="PICKED_UP">PICKED UP</option>
          <option value="IN_TRANSIT">IN TRANSIT</option>
          <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="FAILED">FAILED</option>
          <option value="RETURNED">RETURNED</option>
        </Select>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Shipping"
        description={`${total} shipment${total === 1 ? "" : "s"} · UAE & GCC courier dispatch and AWB tracking.`}
        actions={
          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
          >
            <Plus className="size-4 shrink-0" />
            <span>Create Shipment</span>
          </Button>
        }
      />

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <StatCard
          title="Pending"
          value={String(summary.pendingCount)}
          icon={Clock}
        />
        <StatCard
          title="In Transit"
          value={String(summary.inTransitCount)}
          icon={Truck}
          accent
        />
        <StatCard
          title="Delivered"
          value={String(summary.deliveredCount)}
          icon={CheckCircle2}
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
            placeholder="Search order #, tracking #, customer..."
            className="pl-9"
          />
        </div>

        <FilterSheet
          title="Filter Shipments"
          activeCount={(status !== "all" ? 1 : 0) + (courier !== "all" ? 1 : 0)}
          onReset={() => {
            setStatus("all");
            setCourier("all");
            setPage(1);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="m-ship-st">Status</Label>
            <Select
              id="m-ship-st"
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="LABEL_CREATED">Label Created</option>
              <option value="PICKED_UP">Picked Up</option>
              <option value="IN_TRANSIT">In Transit</option>
              <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
              <option value="DELIVERED">Delivered</option>
              <option value="FAILED">Failed</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-ship-c">Courier</Label>
            <Select
              id="m-ship-c"
              value={courier}
              onChange={(e) => {
                setPage(1);
                setCourier(e.target.value);
              }}
            >
              <option value="all">All Couriers</option>
              {couriers.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
        </FilterSheet>

        <div className="hidden md:flex items-center gap-2">
          <Select
            aria-label="Filter by shipment status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            wrapperClassName="w-44"
          >
            <option value="all">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="LABEL_CREATED">Label Created</option>
            <option value="PICKED_UP">Picked Up</option>
            <option value="IN_TRANSIT">In Transit</option>
            <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
            <option value="DELIVERED">Delivered</option>
            <option value="FAILED">Failed</option>
          </Select>
          <Select
            aria-label="Filter by courier"
            value={courier}
            onChange={(e) => {
              setPage(1);
              setCourier(e.target.value);
            }}
            wrapperClassName="w-40"
          >
            <option value="all">All Couriers</option>
            {couriers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <ResponsiveDataView
        data={items}
        keyExtractor={(d) => d.id}
        columns={columns}
        emptyState={
          <EmptyState
            icon={Truck}
            title="No Shipments Created Yet"
            description="Assign a courier and tracking number to dispatch orders across the UAE and GCC."
            action={
              <Button type="button" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                <span>Create First Shipment</span>
              </Button>
            }
          />
        }
        renderMobileCard={(d) => (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/orders/${d.orderId}`}
                    className="font-mono text-xs font-semibold text-foreground"
                  >
                    {d.orderNumber}
                  </Link>
                  <p className="text-sm font-semibold text-foreground">
                    {d.customerName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {d.courierName} · {d.trackingNumber ?? "No AWB"}
                  </p>
                </div>
                <StatusBadge
                  status={mapDeliveryStatus(d.status)}
                  label={d.status}
                />
              </div>

              <Select
                aria-label={`Update status for ${d.orderNumber}`}
                value={d.status}
                onChange={(e) => handleStatusUpdate(d.id, e.target.value)}
              >
                <option value="PENDING">PENDING</option>
                <option value="LABEL_CREATED">LABEL CREATED</option>
                <option value="PICKED_UP">PICKED UP</option>
                <option value="IN_TRANSIT">IN TRANSIT</option>
                <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
                <option value="DELIVERED">DELIVERED</option>
                <option value="FAILED">FAILED</option>
                <option value="RETURNED">RETURNED</option>
              </Select>
            </CardContent>
          </Card>
        )}
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={(p) => setPage(p)}
      />

      <CreateDeliverySheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={() => {
          fetchDeliveries({ q: search, st: status, c: courier, p: 1 });
          router.refresh();
        }}
      />
    </div>
  );
}
