"use client";

import * as React from "react";
import { ImagePlus, Plus, Shirt, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { ErrorMessage } from "@/components/crm/form-field";

interface VariantDraft {
  title: string;
  size: string;
  color: string;
  sku: string;
  price: string;
  inventoryQty: string;
}

interface ImageDraft {
  url: string;
  r2Key?: string | null;
  altText?: string;
}

interface CustomProductSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  initialProduct?: {
    id: string;
    title: string;
    description: string | null;
    category: string | null;
    sku: string | null;
    basePrice: number;
    compareAtPrice: number | null;
    status: "ACTIVE" | "DRAFT" | "ARCHIVED";
    variants: {
      title: string;
      size: string | null;
      color: string | null;
      sku: string | null;
      price: number;
      inventoryQty: number | null;
    }[];
    images: {
      url: string;
      r2Key?: string | null;
      altText?: string | null;
    }[];
  };
}

export function CustomProductSheet({
  open,
  onOpenChange,
  onSuccess,
  initialProduct,
}: CustomProductSheetProps) {
  const { toast } = useToast();
  const isEdit = Boolean(initialProduct);

  const [title, setTitle] = React.useState(initialProduct?.title ?? "");
  const [description, setDescription] = React.useState(
    initialProduct?.description ?? ""
  );
  const [category, setCategory] = React.useState(
    initialProduct?.category ?? "Abaya"
  );
  const [sku, setSku] = React.useState(initialProduct?.sku ?? "");
  const [basePrice, setBasePrice] = React.useState(
    initialProduct ? String(initialProduct.basePrice) : ""
  );
  const [compareAtPrice, setCompareAtPrice] = React.useState(
    initialProduct?.compareAtPrice ? String(initialProduct.compareAtPrice) : ""
  );
  const [status, setStatus] = React.useState<"ACTIVE" | "DRAFT" | "ARCHIVED">(
    initialProduct?.status ?? "ACTIVE"
  );
  const [variants, setVariants] = React.useState<VariantDraft[]>(
    () =>
      initialProduct?.variants.map((v) => ({
        title: v.title,
        size: v.size ?? "",
        color: v.color ?? "",
        sku: v.sku ?? "",
        price: String(v.price),
        inventoryQty:
          typeof v.inventoryQty === "number" ? String(v.inventoryQty) : "",
      })) ?? []
  );
  const [images, setImages] = React.useState<ImageDraft[]>(
    () =>
      initialProduct?.images.map((img) => ({
        url: img.url,
        r2Key: img.r2Key,
        altText: img.altText ?? "",
      })) ?? []
  );
  const [uploading, setUploading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads/product-image", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Image upload failed.");
        return;
      }
      setImages((prev) => [
        ...prev,
        { url: data.url, r2Key: data.r2Key, altText: title || file.name },
      ]);
    } catch {
      setError("Network error during image upload.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function addVariant() {
    setVariants((prev) => [
      ...prev,
      {
        title: "",
        size: "",
        color: "",
        sku: "",
        price: basePrice || "0",
        inventoryQty: "",
      },
    ]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const url = isEdit
        ? `/api/products/${initialProduct!.id}`
        : "/api/products";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category,
          sku,
          basePrice: Number(basePrice || 0),
          compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
          status,
          variants: variants.map((v) => ({
            title:
              v.title.trim() ||
              [v.size, v.color].filter(Boolean).join(" / ") ||
              "Standard",
            size: v.size,
            color: v.color,
            sku: v.sku,
            price: Number(v.price || basePrice || 0),
            inventoryQty:
              v.inventoryQty.trim() !== "" ? Number(v.inventoryQty) : null,
          })),
          images,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save custom product.");
        return;
      }

      toast({
        tone: "success",
        title: isEdit ? "Product Updated" : "Custom Product Created",
        description: `${title} saved independently of Shopify.`,
      });
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while saving product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-xl">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <Shirt className="size-4" />
            </span>
            <div>
              <SheetTitle>
                {isEdit ? "Edit Custom CRM Product" : "Add Custom CRM Product"}
              </SheetTitle>
              <SheetDescription>
                Independent of Shopify — managed exclusively in Contessa CRM.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <ErrorMessage message={error} />

            {/* Product Images */}
            <div className="space-y-2">
              <Label>Product Images</Label>
              <div className="flex flex-wrap gap-2.5">
                {images.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="relative size-20 overflow-hidden rounded-xl border border-border bg-secondary"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.altText || "Product"}
                      className="size-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
                      aria-label="Remove image"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}

                <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-background text-xs text-muted-foreground hover:border-brand-gold hover:text-foreground">
                  <ImagePlus className="size-5" />
                  <span>{uploading ? "..." : "Upload"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    disabled={uploading}
                    onChange={handleImageUpload}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cp-title">Product Name *</Label>
              <Input
                id="cp-title"
                required
                placeholder="e.g. Silk Organza Couture Abaya"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-cat">Category</Label>
                <Select
                  id="cp-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="Abaya">Abaya</option>
                  <option value="Dress">Dress</option>
                  <option value="Sheila">Sheila</option>
                  <option value="Couture">Couture</option>
                  <option value="Capsule">Capsule</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cp-status">Status</Label>
                <Select
                  id="cp-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "ACTIVE" | "DRAFT" | "ARCHIVED")
                  }
                >
                  <option value="ACTIVE">Active</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ARCHIVED">Archived</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-price">Price (AED) *</Label>
                <Input
                  id="cp-price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-compare">Compare-At</Label>
                <Input
                  id="cp-compare"
                  type="number"
                  min="0"
                  step="0.01"
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-sku">Base SKU</Label>
                <Input
                  id="cp-sku"
                  placeholder="CC-AB-001"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cp-desc">Description</Label>
              <textarea
                id="cp-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Fabric details, tailoring notes..."
                className="w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              />
            </div>

            {/* Variants Builder */}
            <div className="space-y-2.5 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <Label>Variants (Sizes &amp; Colours)</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addVariant}
                >
                  <Plus className="size-3.5" />
                  <span>Add Variant</span>
                </Button>
              </div>

              {variants.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No extra variants added — a Standard variant using the base
                  price &amp; SKU will be created.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {variants.map((v, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-border bg-background/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted-foreground">
                          Variant #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setVariants((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-muted-foreground hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="Size (e.g. 54)"
                          value={v.size}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, size: e.target.value }
                                  : item
                              )
                            )
                          }
                        />
                        <Input
                          placeholder="Colour (e.g. Onyx)"
                          value={v.color}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, color: e.target.value }
                                  : item
                              )
                            )
                          }
                        />
                        <Input
                          placeholder="SKU"
                          value={v.sku}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, sku: e.target.value }
                                  : item
                              )
                            )
                          }
                        />
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Price (AED)"
                          value={v.price}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, price: e.target.value }
                                  : item
                              )
                            )
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || uploading}>
              {saving
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Create Product"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
