"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Edit3, Lock, Shirt, Trash2 } from "lucide-react";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { StatusBadge } from "@/components/crm/status-badge";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { CustomProductSheet } from "@/components/products/custom-product-sheet";

export interface ProductDetailData {
  id: string;
  sourceType: "SHOPIFY" | "CUSTOM";
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  shopifyProductId: string | null;
  handle: string | null;
  title: string;
  description: string | null;
  category: string | null;
  vendor: string | null;
  sku: string | null;
  basePrice: number;
  compareAtPrice: number | null;
  currency: string;
  syncedAt: string | null;
  createdAt: string;
  updatedAt: string;
  images: {
    id: string;
    url: string;
    r2Key: string | null;
    altText: string | null;
    position: number;
  }[];
  variants: {
    id: string;
    shopifyVariantId: string | null;
    sku: string | null;
    title: string;
    size: string | null;
    color: string | null;
    price: number;
    compareAtPrice: number | null;
    inventoryTracked: boolean;
    inventoryQty: number | null;
  }[];
}

export function ProductDetailView({
  product,
}: {
  product: ProductDetailData;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const isShopify = product.sourceType === "SHOPIFY";

  const [selectedImage, setSelectedImage] = React.useState(
    product.images[0]?.url ?? null
  );
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        toast({
          tone: "error",
          title: "Delete Failed",
          description: data.error ?? "Unable to delete product.",
        });
        return;
      }
      toast({ tone: "success", title: "Custom Product Deleted" });
      router.push("/products");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const showInventory = product.variants.some((v) => v.inventoryTracked);

  const variantColumns: ColumnDef<ProductDetailData["variants"][number]>[] = [
    {
      key: "title",
      header: "Variant",
      cell: (v) => <span className="font-medium text-foreground">{v.title}</span>,
    },
    {
      key: "size",
      header: "Size",
      cell: (v) => <span>{v.size ?? "—"}</span>,
    },
    {
      key: "color",
      header: "Colour",
      cell: (v) => <span>{v.color ?? "—"}</span>,
    },
    {
      key: "sku",
      header: "SKU",
      cell: (v) => (
        <span className="font-mono text-xs text-muted-foreground">
          {v.sku ?? "—"}
        </span>
      ),
    },
    ...(showInventory
      ? [
          {
            key: "inventory",
            header: "Inventory",
            cell: (v: ProductDetailData["variants"][number]) => (
              <span className="font-mono text-xs">
                {v.inventoryTracked && typeof v.inventoryQty === "number"
                  ? v.inventoryQty
                  : "—"}
              </span>
            ),
          },
        ]
      : []),
    {
      key: "price",
      header: "Price",
      className: "text-right",
      cell: (v) => (
        <div className="text-right font-mono">
          <span className="font-semibold text-foreground">
            {formatAED(v.price)}
          </span>
          {v.compareAtPrice && v.compareAtPrice > v.price && (
            <span className="ml-2 text-xs text-muted-foreground line-through">
              {formatAED(v.compareAtPrice)}
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Products</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {product.title}
            </h1>
            <Badge variant={isShopify ? "gold" : "default"}>
              {isShopify ? "Shopify (Read-Only)" : "Custom CRM"}
            </Badge>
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

        {isShopify ? (
          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary/60 px-3.5 py-2 text-xs text-muted-foreground">
            <Lock className="size-3.5" />
            <span>Read-only Shopify record</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(true)}
            >
              <Edit3 className="size-4" />
              <span>Edit</span>
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" />
              <span>Delete</span>
            </Button>
          </div>
        )}
      </div>

      {/* Image Gallery & Metadata */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 overflow-hidden">
          <div className="aspect-square w-full bg-secondary">
            {selectedImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selectedImage}
                alt={product.title}
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-muted-foreground">
                <Shirt className="size-14 opacity-40" />
              </div>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-3 border-t border-border">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img.url)}
                  className={`size-16 shrink-0 overflow-hidden rounded-lg border-2 cursor-pointer ${
                    selectedImage === img.url
                      ? "border-brand-gold"
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.altText || product.title}
                    className="size-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Product Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-2xl font-semibold text-foreground">
                {formatAED(product.basePrice)}
              </span>
              {product.compareAtPrice &&
                product.compareAtPrice > product.basePrice && (
                  <span className="font-mono text-base text-muted-foreground line-through">
                    {formatAED(product.compareAtPrice)}
                  </span>
                )}
            </div>

            {product.description && (
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {product.description}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/50 p-4 text-xs sm:grid-cols-3">
              <div>
                <p className="text-muted-foreground">Category</p>
                <p className="font-medium text-foreground mt-0.5">
                  {product.category ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">SKU</p>
                <p className="font-mono font-medium text-foreground mt-0.5">
                  {product.sku ?? product.variants[0]?.sku ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Source</p>
                <p className="font-medium text-foreground mt-0.5">
                  {isShopify ? "Shopify (Read-Only)" : "Custom CRM"}
                </p>
              </div>
              {product.shopifyProductId && (
                <div>
                  <p className="text-muted-foreground">Shopify Product ID</p>
                  <p className="font-mono font-medium text-foreground mt-0.5">
                    {product.shopifyProductId}
                  </p>
                </div>
              )}
              {product.syncedAt && (
                <div>
                  <p className="text-muted-foreground">Last Synced</p>
                  <p className="font-medium text-foreground mt-0.5">
                    {formatDubaiDate(product.syncedAt)}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Variants Section */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          Variants ({product.variants.length})
        </h2>
        <ResponsiveDataView
          data={product.variants}
          keyExtractor={(v) => v.id}
          columns={variantColumns}
          renderMobileCard={(v) => (
            <Card>
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {v.title}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {v.sku ?? "No SKU"}
                    {v.inventoryTracked && typeof v.inventoryQty === "number"
                      ? ` · Qty: ${v.inventoryQty}`
                      : ""}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="text-sm font-semibold">{formatAED(v.price)}</p>
                  {v.compareAtPrice && v.compareAtPrice > v.price && (
                    <p className="text-xs text-muted-foreground line-through">
                      {formatAED(v.compareAtPrice)}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        />
      </section>

      {!isShopify && (
        <>
          <CustomProductSheet
            open={editOpen}
            onOpenChange={setEditOpen}
            initialProduct={product}
            onSuccess={() => router.refresh()}
          />
          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title="Delete Custom Product"
            description={`Are you sure you want to delete "${product.title}"? This cannot be undone.`}
            confirmLabel="Delete Product"
            destructive
            loading={deleting}
            onConfirm={handleDelete}
          />
        </>
      )}
    </div>
  );
}
