"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Edit3,
  Package,
  Plus,
  RefreshCw,
  Search,
  Shirt,
  Store,
  Tag,
} from "lucide-react";
import { cn, formatAED, formatDubaiDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/crm/empty-state";
import { FilterSheet } from "@/components/crm/filter-sheet";
import { Pagination } from "@/components/crm/pagination";
import { StatusBadge } from "@/components/crm/status-badge";
import { CustomProductSheet } from "@/components/products/custom-product-sheet";

export interface ProductListItem {
  id: string;
  sourceType: "SHOPIFY" | "CUSTOM";
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  shopifyProductId: string | null;
  title: string;
  category: string | null;
  sku: string | null;
  basePrice: number;
  compareAtPrice: number | null;
  currency: string;
  syncedAt: string | null;
  primaryImageUrl: string | null;
  variantsCount: number;
  sizes: string[];
  colors: string[];
}

export interface SyncLogSnapshot {
  id: string;
  status: "RUNNING" | "COMPLETED" | "PARTIAL" | "FAILED";
  startedAt: string;
  finishedAt: string | null;
  totalFetched: number;
  createdCount: number;
  updatedCount: number;
  archivedCount: number;
  failedCount: number;
  errors: unknown;
}

interface ProductStats {
  activeCount: number;
  onSaleCount: number;
  shopifyCount: number;
  customCount: number;
}

interface ProductsWorkspaceProps {
  initialItems: ProductListItem[];
  initialTotal: number;
  initialStats?: ProductStats;
  initialSyncSummary: {
    latestLog: SyncLogSnapshot | null;
    totalShopifyProducts: number;
    shopifyStoreTotal: number;
    balanceToSync: number;
    syncPercent: number;
  };
}

export function ProductsWorkspace({
  initialItems,
  initialTotal,
  initialStats,
  initialSyncSummary,
}: ProductsWorkspaceProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [items, setItems] = React.useState<ProductListItem[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [serverStats, setServerStats] = React.useState<ProductStats | null>(
    initialStats ?? null
  );
  const [syncSummary, setSyncSummary] = React.useState(initialSyncSummary);

  const [search, setSearch] = React.useState("");
  const [sourceType, setSourceType] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [saleOnly, setSaleOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(
    Math.max(1, Math.ceil(initialTotal / 24))
  );
  const [syncing, setSyncing] = React.useState(false);
  const [syncProgressText, setSyncProgressText] = React.useState<string | null>(
    null
  );
  const [addOpen, setAddOpen] = React.useState(false);
  const [showErrors, setShowErrors] = React.useState(false);

  const fetchProducts = React.useCallback(
    async (opts?: { q?: string; src?: string; st?: string; p?: number }) => {
      const params = new URLSearchParams({
        search: opts?.q ?? search,
        sourceType: opts?.src ?? sourceType,
        status: opts?.st ?? status,
        page: String(opts?.p ?? page),
        pageSize: "24",
      });
      const res = await fetch(`/api/products?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        if (data.stats) setServerStats(data.stats);
      }
    },
    [search, sourceType, status, page]
  );

  const didMountRef = React.useRef(false);
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetchProducts({ q: search, src: sourceType, st: status, p: page });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, sourceType, status, page, fetchProducts]);

  async function handleManualSync() {
    setSyncing(true);
    setSyncProgressText("Starting...");
    try {
      let offset = 0;
      let syncLogId: string | undefined;
      let done = false;
      let finalLog: SyncLogSnapshot | null = null;

      while (!done) {
        const res = await fetch("/api/products/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offset, limit: 35, syncLogId }),
        });

        const raw = await res.text();
        let data: {
          ok?: boolean;
          done?: boolean;
          nextOffset?: number;
          totalFetched?: number;
          syncLog?: SyncLogSnapshot;
          error?: string;
        } = {};
        if (raw) {
          try {
            data = JSON.parse(raw) as typeof data;
          } catch {
            data = {};
          }
        }

        if (!res.ok || data.syncLog?.status === "FAILED") {
          if (data.syncLog) {
            finalLog = data.syncLog;
          }
          toast({
            tone: "error",
            title: "Shopify Sync Failed",
            description:
              data.error ??
              `Sync stopped (HTTP ${res.status}). Check details below.`,
          });
          setShowErrors(true);
          break;
        }

        finalLog = data.syncLog ?? null;
        syncLogId = data.syncLog?.id ?? syncLogId;
        done = Boolean(data.done);
        offset = data.nextOffset ?? offset + 35;

        const totalFetched = data.totalFetched ?? 0;
        if (totalFetched > 0) {
          setSyncProgressText(
            `${Math.min(offset, totalFetched)} / ${totalFetched}`
          );
          setSyncSummary((prev) => ({
            ...prev,
            latestLog: finalLog ?? prev.latestLog,
            shopifyStoreTotal: totalFetched,
            syncPercent: Math.min(
              100,
              Math.round((Math.min(offset, totalFetched) / totalFetched) * 100)
            ),
          }));
        }
      }

      const statusRes = await fetch("/api/products/sync");
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        setSyncSummary({
          latestLog: statusData.latestLog,
          totalShopifyProducts: statusData.totalShopifyProducts,
          shopifyStoreTotal: statusData.shopifyStoreTotal,
          balanceToSync: statusData.balanceToSync,
          syncPercent: statusData.syncPercent,
        });
      }

      if (done && finalLog) {
        toast({
          tone: "success",
          title: "Shopify Products Synced",
          description: `Fetched ${finalLog.totalFetched} products (${finalLog.createdCount} new, ${finalLog.updatedCount} updated, ${finalLog.archivedCount} archived).`,
        });
        fetchProducts({ q: search, src: sourceType, st: status, p: 1 });
        router.refresh();
      }
    } catch {
      toast({
        tone: "error",
        title: "Sync Error",
        description: "Unable to reach Shopify sync endpoint.",
      });
    } finally {
      setSyncing(false);
      setSyncProgressText(null);
    }
  }

  const displayedItems = React.useMemo(() => {
    if (!saleOnly) return items;
    return items.filter(
      (p) => p.compareAtPrice !== null && p.compareAtPrice > p.basePrice
    );
  }, [items, saleOnly]);

  const stats = React.useMemo(() => {
    if (serverStats) {
      const activePct =
        total > 0 ? Math.round((serverStats.activeCount / total) * 100) : 0;
      return {
        activeCount: serverStats.activeCount,
        activePct,
        onSaleCount: serverStats.onSaleCount,
        customTotal: serverStats.customCount,
        shopifyTotal: serverStats.shopifyCount,
      };
    }
    const activeCount = items.filter((p) => p.status === "ACTIVE").length;
    const onSaleCount = items.filter(
      (p) => p.compareAtPrice !== null && p.compareAtPrice > p.basePrice
    ).length;
    const customTotal = Math.max(0, total - syncSummary.totalShopifyProducts);
    const activePct =
      items.length > 0 ? Math.round((activeCount / items.length) * 100) : 0;

    return {
      activeCount,
      activePct,
      onSaleCount,
      customTotal,
      shopifyTotal: syncSummary.totalShopifyProducts,
    };
  }, [items, total, serverStats, syncSummary.totalShopifyProducts]);

  const latest = syncSummary.latestLog;
  const syncErrors = Array.isArray(latest?.errors)
    ? (latest.errors as { shopifyProductId?: string; message: string }[])
    : [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DBCE] text-[#53443A]">
            <Shirt className="size-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-[22px] font-semibold tracking-tight text-foreground">
                Products
              </h1>
              <span className="rounded-full bg-[#F5ECE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#50453E]">
                Shopify Catalogue
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {total} product{total === 1 ? "" : "s"} · Contessa Collection
              catalogue.
            </p>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={handleManualSync}
            disabled={syncing}
            className="h-10 w-full justify-center border-[#D4C3BB] text-xs hover:bg-[#FAF2EE] sm:w-auto sm:text-sm"
          >
            <RefreshCw className={`size-4 shrink-0 ${syncing ? "animate-spin" : ""}`} />
            <span className="truncate">
              {syncing
                ? syncProgressText
                  ? `Sync ${syncProgressText}`
                  : "Syncing..."
                : "Sync"}
            </span>
          </Button>
          <Button
            type="button"
            onClick={() => setAddOpen(true)}
            className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
          >
            <Plus className="size-4 shrink-0" />
            <span className="truncate">Add Product</span>
          </Button>
        </div>
      </div>

      {/* Catalogue Sync Status Bar */}
      <Card className="border-[#D4C3BB] bg-card">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Store className="size-4 text-[#543825]" />
                Catalogue Sync
              </span>
              <StatusBadge
                status={
                  syncing
                    ? "processing"
                    : !latest
                      ? "draft"
                      : latest.status === "COMPLETED"
                        ? "active"
                        : latest.status === "FAILED"
                          ? "cancelled"
                          : "pending"
                }
                label={
                  syncing
                    ? "SYNCING..."
                    : latest
                      ? latest.status
                      : "Not Synced Yet"
                }
              />
              <span className="text-muted-foreground">
                Last Sync:{" "}
                <strong className="text-foreground">
                  {latest?.finishedAt
                    ? formatDubaiDate(latest.finishedAt)
                    : "Never"}
                </strong>
              </span>
              {latest && latest.failedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowErrors((v) => !v)}
                  className="inline-flex items-center gap-1 font-medium text-[#B91C1C] hover:underline cursor-pointer"
                >
                  <AlertCircle className="size-3.5" />
                  <span>{latest.failedCount} Failed (Details)</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="text-muted-foreground">
                Store Total:{" "}
                <strong className="font-mono text-foreground tabular-nums">
                  {syncSummary.shopifyStoreTotal}
                </strong>
              </span>
              <span className="text-muted-foreground">
                Synced:{" "}
                <strong className="font-mono text-[#15803D] tabular-nums">
                  {syncSummary.totalShopifyProducts}
                </strong>
              </span>
              <span className="text-muted-foreground">
                Balance:{" "}
                <strong className="font-mono text-[#B45309] tabular-nums">
                  {syncSummary.balanceToSync}
                </strong>
              </span>
              <span className="font-mono text-sm font-semibold text-[#543825] tabular-nums">
                {syncSummary.syncPercent}%
              </span>
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5ECE9]">
            <div
              className="h-full rounded-full bg-[#543825] transition-all duration-300"
              style={{ width: `${syncSummary.syncPercent}%` }}
            />
          </div>
        </CardContent>
        {showErrors && syncErrors.length > 0 && (
          <div className="border-t border-border bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B] space-y-1">
            {syncErrors.map((err, idx) => (
              <p key={idx}>
                {err.shopifyProductId ? `[${err.shopifyProductId}] ` : ""}
                {err.message}
              </p>
            ))}
          </div>
        )}
      </Card>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Card className="overflow-hidden border-[#D4C3BB] bg-card">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Total Products</span>
              <Package className="size-3.5 sm:size-4 shrink-0 text-[#543825]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-semibold tabular-nums text-foreground truncate">
              {total}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {syncSummary.totalShopifyProducts} Shopify · {stats.customTotal}{" "}
              Custom
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Active Listings</span>
              <CheckCircle2 className="size-3.5 sm:size-4 shrink-0 text-[#15803D]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-semibold tabular-nums text-foreground truncate">
              {stats.activeCount}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {stats.activePct}% of catalogue
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">Synced Shopify</span>
              <Cloud className="size-3.5 sm:size-4 shrink-0 text-[#264349]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-semibold tabular-nums text-foreground truncate">
              {syncSummary.totalShopifyProducts}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              {syncSummary.balanceToSync} remaining
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#D4C3BB] bg-card">
          <CardContent className="p-3 sm:p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-muted-foreground">
              <span className="truncate">On Sale</span>
              <Tag className="size-3.5 sm:size-4 shrink-0 text-[#B45309]" />
            </div>
            <p className="font-mono text-lg sm:text-2xl font-semibold tabular-nums text-foreground truncate">
              {stats.onSaleCount}
            </p>
            <p className="truncate text-[10px] sm:text-[11px] text-muted-foreground">
              Markdown active
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter Toolbar */}
      <Card className="border-[#D4C3BB] bg-card">
        <CardContent className="p-3 sm:p-3.5 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search by title, SKU, or category..."
              className="pl-9 rounded-lg h-10"
            />
          </div>

          <FilterSheet
            title="Filter Products"
            activeCount={
              (sourceType !== "all" ? 1 : 0) +
              (status !== "all" ? 1 : 0) +
              (saleOnly ? 1 : 0)
            }
            onReset={() => {
              setSourceType("all");
              setStatus("all");
              setSaleOnly(false);
              setPage(1);
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="m-src">Source</Label>
              <Select
                id="m-src"
                value={sourceType}
                onChange={(e) => {
                  setPage(1);
                  setSourceType(e.target.value);
                }}
              >
                <option value="all">All Sources</option>
                <option value="SHOPIFY">Shopify (Read-Only)</option>
                <option value="CUSTOM">Custom CRM</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-st">Status</Label>
              <Select
                id="m-st"
                value={status}
                onChange={(e) => {
                  setPage(1);
                  setStatus(e.target.value);
                }}
              >
                <option value="all">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </div>
          </FilterSheet>

          <div className="hidden md:flex items-center gap-2.5">
            <Select
              aria-label="Filter by source"
              value={sourceType}
              onChange={(e) => {
                setPage(1);
                setSourceType(e.target.value);
              }}
              wrapperClassName="w-44"
              className="rounded-lg h-10"
            >
              <option value="all">All Sources</option>
              <option value="SHOPIFY">Shopify</option>
              <option value="CUSTOM">Custom CRM</option>
            </Select>

            <Select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
              wrapperClassName="w-36"
              className="rounded-lg h-10"
            >
              <option value="all">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSaleOnly((v) => !v)}
            className={cn(
              "h-10 rounded-lg px-3 text-xs gap-1.5 ml-auto",
              saleOnly
                ? "border-[#B45309] bg-[#FEF3C7] text-[#78350F] hover:bg-[#fde68a]"
                : "border-[#D4C3BB]"
            )}
          >
            <Tag className="size-3.5" />
            <span>On Sale Only</span>
          </Button>
        </CardContent>
      </Card>

      {/* Product Gallery Grid */}
      {displayedItems.length === 0 ? (
        <EmptyState
          icon={Shirt}
          title={
            search || sourceType !== "all" || status !== "all" || saleOnly
              ? "No products match these filters"
              : "No Products in Catalogue"
          }
          description={
            search || sourceType !== "all" || status !== "all" || saleOnly
              ? "Try clearing your search or filters."
              : "Click 'Sync Catalogue' to import your read-only Shopify abayas and dresses, or add a custom piece."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleManualSync}
                disabled={syncing}
              >
                <RefreshCw className="size-4" />
                <span>Sync Catalogue</span>
              </Button>
              <Button
                type="button"
                onClick={() => setAddOpen(true)}
                className="bg-[#543825] text-white hover:bg-[#6E4F3A]"
              >
                <Plus className="size-4" />
                <span>Add Custom Product</span>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {displayedItems.map((product) => (
            <Card
              key={product.id}
              className="group flex h-full flex-col justify-between overflow-hidden border-[#D4C3BB] transition-all hover:border-[#543825] hover:shadow-sm"
            >
              <Link href={`/products/${product.id}`} className="flex flex-col">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F5ECE9]">
                  {product.primaryImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.primaryImageUrl}
                      alt={product.title}
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <Shirt className="size-10 opacity-40" />
                    </div>
                  )}
                  <div className="absolute left-3 top-3">
                    <span className="inline-flex items-center rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#1E1B19] shadow-xs">
                      {product.sourceType === "SHOPIFY" ? "Shopify" : "Custom"}
                    </span>
                  </div>
                  <div className="absolute right-3 top-3">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs",
                        product.status === "ACTIVE"
                          ? "bg-[#DCFCE7] text-[#166534]"
                          : product.status === "ARCHIVED"
                            ? "bg-[#FEF2F2] text-[#991B1B]"
                            : "bg-[#FEF3C7] text-[#78350F]"
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          product.status === "ACTIVE"
                            ? "bg-[#15803D]"
                            : product.status === "ARCHIVED"
                              ? "bg-[#B91C1C]"
                              : "bg-[#B45309]"
                        )}
                      />
                      {product.status}
                    </span>
                  </div>
                </div>

                <div className="p-4 space-y-1">
                  {(product.sku || product.category) && (
                    <p className="font-mono text-[11px] text-muted-foreground truncate tabular-nums">
                      {[product.sku, product.category]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  <h3 className="text-sm font-semibold text-foreground line-clamp-2 leading-snug">
                    {product.title}
                  </h3>
                </div>
              </Link>

              <div className="flex items-center justify-between gap-2 border-t border-[#D4C3BB]/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                    {formatAED(product.basePrice)}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    {product.compareAtPrice &&
                      product.compareAtPrice > product.basePrice && (
                        <span className="font-mono line-through tabular-nums">
                          {formatAED(product.compareAtPrice)}
                        </span>
                      )}
                    <span>
                      {product.variantsCount} variant
                      {product.variantsCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-lg px-2.5 text-xs shrink-0 border-[#D4C3BB] hover:bg-[#FAF2EE]"
                >
                  <Link href={`/products/${product.id}`}>
                    <Edit3 className="size-3.5 text-[#543825]" />
                    <span>Manage</span>
                  </Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={(p) => setPage(p)}
      />

      <CustomProductSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        onSuccess={() => {
          fetchProducts({ q: search, src: sourceType, st: status, p: 1 });
          router.refresh();
        }}
      />
    </div>
  );
}
