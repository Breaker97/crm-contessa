import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatAED(amount: number): string {
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDubaiDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function getDeliveryCountdown(
  expectedDeliveryDate: Date | string | null | undefined
): { label: string; daysRemaining: number; isUrgentSoon: boolean } | null {
  if (!expectedDeliveryDate) return null;
  const target =
    typeof expectedDeliveryDate === "string"
      ? new Date(expectedDeliveryDate)
      : expectedDeliveryDate;

  // Compare calendar days in Asia/Dubai (UTC+4)
  const dubaiOffset = 4 * 60 * 60 * 1000;
  const nowDay = Math.floor((Date.now() + dubaiOffset) / 86_400_000);
  const targetDay = Math.floor(
    (target.getTime() + dubaiOffset) / 86_400_000
  );
  const diff = targetDay - nowDay;

  if (diff < 0) {
    return {
      label: `Overdue by ${Math.abs(diff)}d`,
      daysRemaining: diff,
      isUrgentSoon: true,
    };
  }
  if (diff === 0) {
    return { label: "Due Today", daysRemaining: 0, isUrgentSoon: true };
  }
  if (diff === 1) {
    return { label: "Due Tomorrow (1d)", daysRemaining: 1, isUrgentSoon: true };
  }
  return {
    label: `${diff} days left`,
    daysRemaining: diff,
    isUrgentSoon: diff <= 2,
  };
}

/**
 * Formats a UAE Emirates ID as 784-YYYY-NNNNNNN-C (15 digits with hyphens).
 */
export function formatEmiratesId(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 15);
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  if (digits.length <= 14) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 14)}-${digits.slice(14)}`;
}

/**
 * Formats a UAE phone number consistently as "+971 XX XXX XXXX" (mobile)
 * or "+971 X XXX XXXX" (landline). Falls back to whitespace-collapsed input.
 */
export function formatUaePhone(value: string | null | undefined): string {
  if (!value) return "—";
  const digits = value.replace(/\D/g, "");
  let local = digits;

  if (local.startsWith("00971")) {
    local = local.slice(5);
  } else if (local.startsWith("971")) {
    local = local.slice(3);
  } else if (local.startsWith("0") && local.length === 10) {
    local = local.slice(1);
  }

  // UAE mobile: 9 digits starting with 5 -> +971 5X XXX XXXX
  if (local.length === 9 && local.startsWith("5")) {
    return `+971 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 9)}`;
  }
  // UAE landline: 8 digits -> +971 X XXX XXXX
  if (local.length === 8) {
    return `+971 ${local.slice(0, 1)} ${local.slice(1, 4)} ${local.slice(4, 8)}`;
  }

  return value.replace(/\s+/g, " ").trim();
}

/**
 * Returns whether a salary balance sheet entry is still within the 2-day (48h) rollback/edit window.
 */
export function getSalaryRollbackStatus(createdAtIso: string): {
  canModify: boolean;
  hoursRemaining: number;
} {
  const createdMs = new Date(createdAtIso).getTime();
  const expiresMs = createdMs + 2 * 24 * 60 * 60 * 1000;
  const diffMs = expiresMs - Date.now();
  if (diffMs <= 0) {
    return { canModify: false, hoursRemaining: 0 };
  }
  return {
    canModify: true,
    hoursRemaining: Math.max(1, Math.ceil(diffMs / 3_600_000)),
  };
}

/**
 * Returns whole days remaining until an ISO date (negative if already past).
 */
export function getDaysUntilDate(isoDate: string): number {
  return Math.ceil((new Date(isoDate).getTime() - Date.now()) / 86_400_000);
}

/**
 * Formats a date as "Month YYYY" in Asia/Dubai timezone (e.g., "December 2026").
 */
export function formatDubaiMonthYear(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dubai",
    month: "long",
    year: "numeric",
  }).format(date);
}
