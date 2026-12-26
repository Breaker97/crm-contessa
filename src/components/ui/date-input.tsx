"use client";

import * as React from "react";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

interface DateInputProps {
  id?: string;
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}

function isoToDisplay(iso: string): string {
  if (!iso) return "";
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function digitsToMasked(digits: string): string {
  const clean = digits.replace(/\D/g, "").slice(0, 8);
  if (clean.length <= 2) return clean;
  if (clean.length <= 4) return `${clean.slice(0, 2)}/${clean.slice(2)}`;
  return `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4)}`;
}

function displayToIso(display: string): string | null {
  const match = display.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const dd = Number(match[1]);
  const mm = Number(match[2]);
  const yyyy = Number(match[3]);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 1900 || yyyy > 2100) {
    return null;
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/**
 * UAE-standard DD/MM/YYYY date input (supports typing DDMMYYYY directly or using the calendar picker).
 * Emits standard YYYY-MM-DD ISO date strings to parent state.
 */
export function DateInput({
  id,
  value,
  onChange,
  required,
  disabled,
  className,
  placeholder = "DD/MM/YYYY",
}: DateInputProps) {
  const [editingText, setEditingText] = React.useState<string | null>(null);
  const nativePickerRef = React.useRef<HTMLInputElement>(null);

  const displayValue = editingText ?? isoToDisplay(value);

  function handleTextChange(e: React.ChangeEvent<HTMLInputElement>) {
    const masked = digitsToMasked(e.target.value);
    setEditingText(masked);

    if (masked === "") {
      onChange("");
      return;
    }

    const iso = displayToIso(masked);
    if (iso) {
      onChange(iso);
      setEditingText(null);
    }
  }

  return (
    <div className={cn("relative flex items-center", className)}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        maxLength={10}
        required={required}
        disabled={disabled}
        value={displayValue}
        onChange={handleTextChange}
        onBlur={() => setEditingText(null)}
        placeholder={placeholder}
        className="flex min-h-11 md:min-h-10 w-full rounded-xl border border-input bg-card px-3.5 py-2 pr-10 text-base md:text-sm font-mono text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-brand-gold disabled:cursor-not-allowed disabled:opacity-50"
      />
      <input
        ref={nativePickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="sr-only"
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          const el = nativePickerRef.current;
          if (!el) return;
          if (typeof el.showPicker === "function") {
            el.showPicker();
          } else {
            el.focus();
            el.click();
          }
        }}
        aria-label="Open calendar"
        className="absolute right-2.5 inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
      >
        <Calendar className="size-4" />
      </button>
    </div>
  );
}
