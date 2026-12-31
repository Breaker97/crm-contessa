"use client";

import { Globe } from "lucide-react";

const UAE_MATCHERS = new Set([
  "uae",
  "ae",
  "are",
  "united arab emirates",
  "u.a.e",
  "u.a.e.",
]);

export function isInternationalCountry(country?: string | null): boolean {
  if (!country) return false;
  const normalized = country.trim().toLowerCase();
  if (!normalized) return false;
  return !UAE_MATCHERS.has(normalized);
}

export function InternationalOrderBadge({
  country,
}: {
  country?: string | null;
}) {
  if (!isInternationalCountry(country)) return null;

  return (
    <span className="animate-intl-glow animate-intl-shimmer relative inline-flex items-center gap-1 overflow-hidden rounded-full border border-[#7a5d10]/30 bg-gradient-to-r from-[#8c6d17] via-[#c8a96e] to-[#7a5d10] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-xs whitespace-nowrap">
      <Globe
        className="size-3 shrink-0 text-amber-100 animate-spin"
        style={{ animationDuration: "7s" }}
      />
      <span>International{country ? ` · ${country.trim()}` : " Order"}</span>
    </span>
  );
}
