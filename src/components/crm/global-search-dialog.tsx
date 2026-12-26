"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { MAIN_NAVIGATION } from "@/lib/navigation";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface GlobalSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onQuickOrder: () => void;
}

export function GlobalSearchDialog({
  open,
  onOpenChange,
  onQuickOrder,
}: GlobalSearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MAIN_NAVIGATION;
    return MAIN_NAVIGATION.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [query]);

  function navigateTo(href: string) {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 gap-0 overflow-hidden max-w-lg">
        <DialogHeader className="sr-only">
          <DialogTitle>Search Contessa CRM</DialogTitle>
          <DialogDescription>
            Jump to any section or start a quick order.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center border-b border-border px-4 py-3 gap-3">
          <Search className="size-4 text-muted-foreground shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search modules, orders, customers..."
            className="border-0 shadow-none focus-visible:ring-0 px-0 min-h-8 h-8"
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onQuickOrder();
            }}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-brand-gold-deep bg-accent/60 hover:bg-accent transition-colors cursor-pointer"
          >
            <span>+ Create New Order</span>
            <span className="text-xs text-muted-foreground">Action</span>
          </button>

          {filtered.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.href)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-secondary/70 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="size-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {item.label}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {item.description}
                    </p>
                  </div>
                </div>
                <ArrowRight className="size-3.5 text-muted-foreground shrink-0" />
              </button>
            );
          })}

          {filtered.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              No matching modules found.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
