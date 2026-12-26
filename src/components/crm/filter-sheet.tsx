"use client";

import * as React from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface FilterSheetProps {
  title?: string;
  description?: string;
  activeCount?: number;
  onReset?: () => void;
  children: React.ReactNode;
}

/**
 * Uses a mobile-friendly bottom sheet on small screens and a right drawer on larger viewports.
 */
export function FilterSheet({
  title = "Filter Records",
  description = "Narrow down results by status, emirate, or date range.",
  activeCount = 0,
  onReset,
  children,
}: FilterSheetProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="gap-2 md:hidden">
          <SlidersHorizontal className="size-4" />
          <span>Filters</span>
          {activeCount > 0 && (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto px-5 py-2 space-y-4">{children}</div>
        <SheetFooter>
          {onReset && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onReset();
                setOpen(false);
              }}
            >
              Reset
            </Button>
          )}
          <Button type="button" onClick={() => setOpen(false)}>
            Apply Filters
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
