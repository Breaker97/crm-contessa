"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Plus,
  RefreshCw,
  Search,
  Shirt,
  Store,
} from "lucide-react";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/crm/page-header";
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

interface ProductsWorkspaceProps {
  initialItems: ProductListItem[];
  initialTotal: number;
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
  initialSyncSummary,
}: ProductsWorkspaceProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [items, setItems] = React.useState<ProductListItem[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [syncSummary, setSyncSummary] = React.useState(initialSyncSummary);

  const [search, setSearch] = React.useState("");
  const [sourceType, setSourceType] = React.useState("all");
  const [status, setStatus] = React.useState("all");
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
              data.error ?? `Sync stopped (HTTP ${res.status}). Check details below.`,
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

  const latest = syncSummary.latestLog;
  const syncErrors = Array.isArray(latest?.errors)
    ? (latest.errors as { shopifyProductId?: string; message: string }[])
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description={`${total} product${total === 1 ? "" : "s"} · Contessa Collection catalogue.`}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleManualSync}
              disabled={syncing}
            >
              <RefreshCw
                className={`size-4 ${syncing ? "animate-spin" : ""}`}
              />
              <span>
                {syncing
                  ? syncProgressText
                    ? `Syncing ${syncProgressText}...`
                    : "Syncing..."
                  : "Sync Catalogue"}
              </span>
            </Button>
            <Button type="button" onClick={() => setAddOpen(true)}>
              <Plus className="size-4" />
              <span>Add Custom Product</span>
            </Button>
          </>
        }
      />

      {/* Catalogue Sync Status Strip */}
      <Card className="border-brand-gold/30 bg-accent/35">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <Store className="size-4 text-brand-gold-deep" />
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
                  className="inline-flex items-center gap-1 font-medium text-rose-700 hover:underline cursor-pointer"
                >
                  <AlertCircle className="size-3.5" />
                  <span>{latest.failedCount} Failed (Details)</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span>
                Store Total:{" "}
                <strong className="font-mono text-foreground">
                  {syncSummary.shopifyStoreTotal}
                </strong>
              </span>
              <span>
                Synced:{" "}
                <strong className="font-mono text-emerald-700">
                  {syncSummary.totalShopifyProducts}
                </strong>
              </span>
              <span>
                Balance:{" "}
                <strong className="font-mono text-amber-700">
                  {syncSummary.balanceToSync}
                </strong>
              </span>
              <span className="font-mono font-semibold text-foreground">
                {syncSummary.syncPercent}%
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-brand-gold transition-all duration-300"
              style={{ width: `${syncSummary.syncPercent}%` }}
            />
          </div>
        </CardContent>
        {showErrors && syncErrors.length > 0 && (
          <div className="border-t border-border bg-rose-50/80 px-4 py-3 text-xs text-rose-900 space-y-1">
            {syncErrors.map((err, idx) => (
              <p key={idx}>
                {err.shopifyProductId ? `[${err.shopifyProductId}] ` : ""}
                {err.message}
              </p>
            ))}
          </div>
        )}
      </Card>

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
            placeholder="Search by title, SKU, or category..."
            className="pl-9"
          />
        </div>

        <FilterSheet
          title="Filter Products"
          activeCount={
            (sourceType !== "all" ? 1 : 0) + (status !== "all" ? 1 : 0)
          }
          onReset={() => {
            setSourceType("all");
            setStatus("all");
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

        <div className="hidden md:flex items-center gap-2">
          <Select
            aria-label="Filter by source"
            value={sourceType}
            onChange={(e) => {
              setPage(1);
              setSourceType(e.target.value);
            }}
            wrapperClassName="w-44"
          >
            <option value="all">All Sources</option>
            <option value="SHOPIFY">Shopify (Read-Only)</option>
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
          >
            <option value="all">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
        </div>
      </div>

      {/* Product Gallery Grid */}
      {items.length === 0 ? (
        <EmptyState
          icon={Shirt}
          title="No Products in Catalogue"
          description="Click 'Sync Shopify' to import your read-only Shopify abayas and dresses, or click 'Add Custom Product' to create an independent CRM piece."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleManualSync}
                disabled={syncing}
              >
                <RefreshCw className="size-4" />
                <span>Sync Shopify</span>
              </Button>
              <Button type="button" onClick={() => setAddOpen(true)}>
                <Plus className="size-4" />
                <span>Add Custom Product</span>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((product) => (
            <Link key={product.id} href={`/products/${product.id}`}>
              <Card className="group h-full overflow-hidden transition-all hover:border-brand-gold/60 hover:shadow-sm">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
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
                  <div className="absolute left-2.5 top-2.5 flex gap-1.5">
                    <Badge
                      variant={
                        product.sourceType === "SHOPIFY" ? "gold" : "default"
                      }
                    >
                      {product.sourceType === "SHOPIFY"
                        ? "Shopify"
                        : "Custom CRM"}
                    </Badge>
                  </div>
                  <div className="absolute right-2.5 top-2.5">
                    <StatusBadge
                      status={
                        product.status === "ACTIVE"
                          ? "active"
                          : product.status === "ARCHIVED"
                            ? "cancelled"
                            : "draft"
                      }
                      label={product.status}
                    />
                  </div>
                </div>

                <CardContent className="p-4 space-y-2">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground line-clamp-1">
                      {product.title}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {product.category ?? "Uncategorized"}
                      {product.sku ? ` · ${product.sku}` : ""}
                    </p>
                  </div>

                  <div className="flex items-baseline justify-between pt-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {formatAED(product.basePrice)}
                      </span>
                      {product.compareAtPrice &&
                        product.compareAtPrice > product.basePrice && (
                          <span className="font-mono text-xs text-muted-foreground line-through">
                            {formatAED(product.compareAtPrice)}
                          </span>
                        )}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {product.variantsCount} variant
                      {product.variantsCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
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
