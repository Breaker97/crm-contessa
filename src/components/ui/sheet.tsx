"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;
const SheetPortal = SheetPrimitive.Portal;

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-foreground/35 backdrop-blur-[2px]",
      className
    )}
    {...props}
  />
));
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName;

const sheetVariants = cva(
  "fixed z-50 flex flex-col bg-card text-card-foreground shadow-2xl transition-transform",
  {
    variants: {
      side: {
        top: "inset-x-0 top-0 border-b border-border rounded-b-2xl max-h-[85dvh]",
        bottom:
          "inset-x-0 bottom-0 border-t border-border rounded-t-3xl max-h-[92dvh] md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:bottom-auto md:w-[calc(100%-2rem)] md:max-w-lg md:max-h-[88dvh] md:rounded-2xl md:border",
        left: "inset-y-0 left-0 h-full w-80 border-r border-border",
        right:
          "inset-y-0 right-0 h-full w-full sm:max-w-md border-l border-border",
      },
    },
    defaultVariants: {
      side: "right",
    },
  }
);

interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>,
    VariantProps<typeof sheetVariants> {
  showHandle?: boolean;
}

const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  SheetContentProps
>(({ side = "right", className, children, showHandle, ...props }, ref) => {
  const isBottom = side === "bottom";
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        ref={ref}
        className={cn(sheetVariants({ side }), className)}
        {...props}
      >
        {(showHandle ?? isBottom) && (
          <div className="flex justify-center pt-3 pb-1 md:hidden">
            <div className="h-1.5 w-10 rounded-full bg-border" />
          </div>
        )}
        <SheetPrimitive.Close
          aria-label="Close"
          className="absolute right-3.5 top-3.5 inline-flex size-9 items-center justify-center rounded-full border border-[#D4C3BB] bg-[#FAF2EE] text-[#543825] shadow-2xs transition-all duration-150 hover:scale-105 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#543825]/30 cursor-pointer"
        >
          <X className="size-4 stroke-[2.5]" />
          <span className="sr-only">Close</span>
        </SheetPrimitive.Close>
        {children}
      </SheetPrimitive.Content>
    </SheetPortal>
  );
});
SheetContent.displayName = SheetPrimitive.Content.displayName;

function SheetHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col space-y-1 px-4 pt-3.5 pb-3 pr-14 text-left sm:px-5 sm:pt-4",
        className
      )}
      {...props}
    />
  );
}

function SheetFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 mt-auto flex flex-row items-center gap-2 border-t border-border bg-card/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:justify-end sm:px-5 sm:py-3.5 md:rounded-b-2xl [&>button]:flex-1 sm:[&>button]:flex-none",
        className
      )}
      {...props}
    />
  );
}

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold text-foreground", className)}
    {...props}
  />
));
SheetTitle.displayName = SheetPrimitive.Title.displayName;

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
SheetDescription.displayName = SheetPrimitive.Description.displayName;

export {
  Sheet,
  SheetPortal,
  SheetOverlay,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
