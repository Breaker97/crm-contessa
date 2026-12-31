"use client";

import * as React from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import {
  OTHER_NATIONALITIES,
  TOP_NATIONALITIES,
  getNationalityCode,
  type NationalityOption,
} from "@/lib/nationalities";
import { cn } from "@/lib/utils";

interface NationalitySelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

function FlagImg({ code, name }: { code: string; name: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${code.toLowerCase()}.png`}
      alt={`${name} flag`}
      width={20}
      height={14}
      className="h-[14px] w-[20px] shrink-0 rounded-[2px] border border-black/10 object-cover"
    />
  );
}

export function NationalitySelect({
  id,
  value,
  onChange,
  required,
}: NationalitySelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    const t = setTimeout(() => searchInputRef.current?.focus(), 40);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
      clearTimeout(t);
    };
  }, [open]);

  const q = query.trim().toLowerCase();
  const filteredTop = q
    ? TOP_NATIONALITIES.filter((n) => n.name.toLowerCase().includes(q))
    : TOP_NATIONALITIES;
  const filteredOther = q
    ? OTHER_NATIONALITIES.filter((n) => n.name.toLowerCase().includes(q))
    : OTHER_NATIONALITIES;

  const selectedCode = getNationalityCode(value);

  function selectOption(opt: NationalityOption) {
    onChange(opt.name);
    setQuery("");
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Hidden input keeps native form required validation working */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0 opacity-0"
        />
      )}

      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-11 md:h-10 w-full items-center justify-between gap-2 rounded-xl border bg-card px-3.5 text-left text-sm transition-all duration-150 cursor-pointer",
          open
            ? "border-[#543825] ring-2 ring-[#543825]/15"
            : "border-input hover:border-[#b59260]"
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {value && selectedCode && (
            <FlagImg code={selectedCode} name={value} />
          )}
          <span
            className={cn(
              "truncate",
              value ? "font-medium text-foreground" : "text-muted-foreground"
            )}
          >
            {value || "Select nationality..."}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180 text-[#543825]"
          )}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-[#D4C3BB] bg-card shadow-xl animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-150"
        >
          {/* Search box */}
          <div className="border-b border-border/80 bg-[#FAF2EE]/60 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country..."
                className="h-8 w-full rounded-lg border border-input bg-white pl-8 pr-2.5 text-xs focus:border-[#543825] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5">
            {filteredTop.length > 0 && (
              <div className="space-y-0.5">
                <p className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Top Countries
                </p>
                {filteredTop.map((n) => {
                  const active =
                    value.trim().toLowerCase() === n.name.toLowerCase();
                  return (
                    <button
                      key={n.code}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => selectOption(n)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                        active
                          ? "bg-[#FAF2EE] font-semibold text-[#543825]"
                          : "hover:bg-secondary/70 text-foreground"
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <FlagImg code={n.code} name={n.name} />
                        <span className="truncate">{n.name}</span>
                      </span>
                      {active && (
                        <Check className="size-4 shrink-0 text-[#543825]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredTop.length > 0 && filteredOther.length > 0 && (
              <div className="my-1.5 border-t border-border/80" />
            )}

            {filteredOther.length > 0 && (
              <div className="space-y-0.5">
                <p className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  All Countries (A–Z)
                </p>
                {filteredOther.map((n) => {
                  const active =
                    value.trim().toLowerCase() === n.name.toLowerCase();
                  return (
                    <button
                      key={n.code}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => selectOption(n)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                        active
                          ? "bg-[#FAF2EE] font-semibold text-[#543825]"
                          : "hover:bg-secondary/70 text-foreground"
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <FlagImg code={n.code} name={n.name} />
                        <span className="truncate">{n.name}</span>
                      </span>
                      {active && (
                        <Check className="size-4 shrink-0 text-[#543825]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredTop.length === 0 && filteredOther.length === 0 && (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No country found for &ldquo;{query}&rdquo;
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
