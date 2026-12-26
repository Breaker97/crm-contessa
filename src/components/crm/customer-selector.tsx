"use client";

import { Users } from "lucide-react";
import { Select } from "@/components/ui/select";

export interface CustomerOption {
  id: string;
  fullName: string;
  phone: string;
}

interface CustomerSelectorProps {
  customers: CustomerOption[];
  value: string;
  onChange: (customerId: string) => void;
  disabled?: boolean;
}

export function CustomerSelector({
  customers,
  value,
  onChange,
  disabled,
}: CustomerSelectorProps) {
  return (
    <div className="relative">
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || customers.length === 0}
        aria-label="Select customer"
      >
        <option value="">
          {customers.length === 0
            ? "No customers yet (Part 2)"
            : "Select a customer..."}
        </option>
        {customers.map((c) => (
          <option key={c.id} value={c.id}>
            {c.fullName} · {c.phone}
          </option>
        ))}
      </Select>
      {customers.length === 0 && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Users className="size-3.5" />
          <span>Customer directory connects in Part 2.</span>
        </p>
      )}
    </div>
  );
}
