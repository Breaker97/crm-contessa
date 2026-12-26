"use client";

import { Shirt } from "lucide-react";
import { Select } from "@/components/ui/select";

export interface ProductOption {
  id: string;
  title: string;
  sku?: string | null;
}

interface ProductSelectorProps {
  products: ProductOption[];
  value: string;
  onChange: (productId: string) => void;
  disabled?: boolean;
}

export function ProductSelector({
  products,
  value,
  onChange,
  disabled,
}: ProductSelectorProps) {
  return (
    <div className="relative">
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || products.length === 0}
        aria-label="Select product"
      >
        <option value="">
          {products.length === 0
            ? "No synced products yet (Part 2)"
            : "Select a product..."}
        </option>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
            {p.sku ? ` (${p.sku})` : ""}
          </option>
        ))}
      </Select>
      {products.length === 0 && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Shirt className="size-3.5" />
          <span>Read-only Shopify product catalog syncs in Part 2.</span>
        </p>
      )}
    </div>
  );
}
