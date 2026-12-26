"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

interface ParsedOption {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

function extractOptions(children: React.ReactNode): ParsedOption[] {
  const result: ParsedOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      result.push(...extractOptions(fragProps.children));
      return;
    }
    if (child.type === "option") {
      const optProps = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: React.ReactNode;
      };
      const val =
        optProps.value !== undefined
          ? String(optProps.value)
          : typeof optProps.children === "string"
            ? optProps.children
            : "";
      result.push({
        value: val,
        label: optProps.children ?? val,
        disabled: optProps.disabled,
      });
    }
  });
  return result;
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      wrapperClassName,
      children,
      value,
      defaultValue,
      onChange,
      disabled,
      id,
      name,
      required,
      "aria-label": ariaLabel,
    },
    ref
  ) => {
    const [open, setOpen] = React.useState(false);
    const [internalValue, setInternalValue] = React.useState(
      defaultValue !== undefined ? String(defaultValue) : ""
    );
    const containerRef = React.useRef<HTMLDivElement>(null);

    const options = React.useMemo(() => extractOptions(children), [children]);
    const currentValue =
      value !== undefined ? String(value) : internalValue || options[0]?.value || "";
    const selectedOption =
      options.find((o) => o.value === currentValue) ?? options[0];

    React.useEffect(() => {
      if (!open) return;
      function handleOutside(e: MouseEvent) {
        if (
          containerRef.current &&
          !containerRef.current.contains(e.target as Node)
        ) {
          setOpen(false);
        }
      }
      function handleKey(e: KeyboardEvent) {
        if (e.key === "Escape") setOpen(false);
      }
      document.addEventListener("mousedown", handleOutside);
      document.addEventListener("keydown", handleKey);
      return () => {
        document.removeEventListener("mousedown", handleOutside);
        document.removeEventListener("keydown", handleKey);
      };
    }, [open]);

    function handleSelect(nextVal: string) {
      if (value === undefined) {
        setInternalValue(nextVal);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: nextVal, name: name ?? "" },
          currentTarget: { value: nextVal, name: name ?? "" },
        } as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      setOpen(false);
    }

    return (
      <div
        ref={containerRef}
        className={cn("relative w-full", wrapperClassName)}
      >
        {/* Hidden native select for form compatibility / ref */}
        <select
          ref={ref}
          id={id ? `${id}-native` : undefined}
          name={name}
          required={required}
          disabled={disabled}
          value={currentValue}
          onChange={onChange}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        >
          {children}
        </select>

        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => !disabled && setOpen((o) => !o)}
          className={cn(
            "flex min-h-11 md:min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-input bg-card px-3.5 py-2 text-left text-base md:text-sm text-foreground shadow-2xs transition-all duration-150 hover:border-brand-gold/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-brand-gold active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
            open && "border-brand-gold ring-2 ring-ring/40",
            className
          )}
        >
          <span className="truncate">
            {selectedOption ? selectedOption.label : "Select..."}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180 text-brand-gold-deep"
            )}
          />
        </button>

        <div
          role="listbox"
          className={cn(
            "absolute left-0 top-full z-50 mt-1.5 w-full min-w-[180px] origin-top overflow-hidden rounded-xl border border-border bg-card p-1 shadow-xl transition-all duration-150",
            open
              ? "pointer-events-auto scale-100 opacity-100 translate-y-0"
              : "pointer-events-none scale-95 opacity-0 -translate-y-1"
          )}
        >
          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {options.map((opt) => {
              const isSelected = opt.value === currentValue;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onClick={() => !opt.disabled && handleSelect(opt.value)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                    isSelected
                      ? "bg-accent font-medium text-foreground"
                      : "text-foreground hover:bg-secondary/70"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <Check className="size-3.5 shrink-0 text-brand-gold-deep" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
