"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";
import { MAIN_NAVIGATION } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CreateOrderSheet } from "@/components/orders/create-order-sheet";
import { BrandLogo } from "@/components/crm/brand-logo";

interface AppShellProps {
  adminName: string;
  adminEmail: string;
  isFaizan?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  adminName,
  adminEmail,
  isFaizan = false,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [ordersMenuOpen, setOrdersMenuOpen] = React.useState(false);
  const [createOrderOpen, setCreateOrderOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [dubaiClock, setDubaiClock] = React.useState<{
    greeting: string;
    dateTime: string;
  } | null>(null);

  React.useEffect(() => {
    function updateClock() {
      const now = new Date();
      const hourStr = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dubai",
        hour: "numeric",
        hour12: false,
      }).format(now);
      const hour = Number(hourStr);
      const greeting =
        hour < 12
          ? "Good morning"
          : hour < 17
            ? "Good afternoon"
            : "Good evening";

      const weekday = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dubai",
        weekday: "long",
      }).format(now);
      const dateStr = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dubai",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(now);
      const timeStr = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dubai",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(now);

      setDubaiClock({
        greeting,
        dateTime: `${weekday}, ${dateStr} · ${timeStr}`,
      });
    }

    updateClock();
    const timer = setInterval(updateClock, 30_000);
    return () => clearInterval(timer);
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isActiveRoute(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const coreNav = MAIN_NAVIGATION.filter((item) => item.group === "core");
  const opsNav = MAIN_NAVIGATION.filter((item) => item.group === "operations");
  const insightsNav = [
    ...MAIN_NAVIGATION.filter((item) => item.group === "insights"),
    ...(isFaizan
      ? [
          {
            id: "admin-logs",
            label: "Admin Logs",
            shortLabel: "Logs",
            href: "/admin-logs",
            icon: ShieldCheck,
            group: "insights" as const,
          },
        ]
      : []),
  ];
  const mobileMoreNav = [
    ...MAIN_NAVIGATION.filter(
      (item) => !["dashboard", "orders", "customers"].includes(item.id)
    ),
    ...(isFaizan
      ? [
          {
            id: "admin-logs",
            label: "Admin Logs",
            shortLabel: "Logs",
            href: "/admin-logs",
            icon: ShieldCheck,
            group: "insights" as const,
          },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-dvh w-full bg-background text-foreground">
      {/* Desktop Expandable Left Sidebar (Dark Theme) */}
      <aside
        className={cn(
          "hidden md:flex md:flex-col md:sticky md:top-0 md:h-dvh md:shrink-0 border-r border-neutral-800/80 bg-neutral-950 text-neutral-100 transition-[width] duration-200",
          sidebarCollapsed ? "w-[74px]" : "w-64"
        )}
      >
        {/* Brand Header (Logo Only) */}
        <div className="flex h-16 items-center justify-between border-b border-neutral-800/80 px-4">
          <Link
            href="/"
            className="flex items-center overflow-hidden"
            title="Contessa Collection CRM"
          >
            <BrandLogo collapsed={sidebarCollapsed} imageOnly inverted size="md" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex size-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {[
            { label: "Core", items: coreNav },
            { label: "Operations", items: opsNav },
            { label: "Insights", items: insightsNav },
          ].map((group) => (
            <div key={group.label} className="space-y-1">
              {!sidebarCollapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActiveRoute(item.href);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-white/12 text-white shadow-2xs border border-brand-gold/30"
                        : "text-neutral-400 hover:bg-white/6 hover:text-neutral-100",
                      sidebarCollapsed && "justify-center px-0"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4.5 shrink-0",
                        active ? "text-brand-gold" : "text-current"
                      )}
                    />
                    {!sidebarCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Admin Footer */}
        <div className="border-t border-neutral-800/80 p-3">
          {!sidebarCollapsed ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-neutral-100 truncate">
                  {adminName}
                </p>
                <p className="text-[11px] text-neutral-400 truncate">
                  {adminEmail}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Sign out"
                className="size-8 shrink-0 text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign out"
              className="w-full text-neutral-400 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-4" />
            </Button>
          )}
          {!sidebarCollapsed && (
            <p className="mt-2.5 text-center text-[10px] tracking-wide text-neutral-500">
              Developed by{" "}
              <span className="font-medium text-neutral-300">Faizan Afzal</span>
            </p>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Compact Mobile Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-center border-b border-border bg-card/95 px-4 backdrop-blur md:hidden relative">
          <Link
            href="/"
            className="flex items-center"
          >
            <BrandLogo size="sm" plain stacked />
          </Link>
        </header>

        {/* Desktop Top Navigation */}
        <header className="sticky top-0 z-30 hidden h-16 items-center justify-between border-b border-border bg-card/95 px-6 backdrop-blur md:flex">
          <div className="min-w-0">
            {dubaiClock ? (
              <div className="flex items-center gap-3">
                <p className="text-sm font-semibold text-foreground truncate">
                  Hello, {adminName} ·{" "}
                  <span className="font-normal text-muted-foreground">
                    {dubaiClock.greeting}
                  </span>
                </p>
                <span className="hidden lg:inline-block h-4 w-px bg-border" />
                <p className="hidden lg:block font-mono text-xs text-muted-foreground">
                  {dubaiClock.dateTime}
                </p>
              </div>
            ) : (
              <p className="text-sm font-semibold text-foreground">
                Hello, {adminName}
              </p>
            )}
          </div>

          {pathname !== "/orders" && (
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateOrderOpen(true)}
              className="gap-1.5"
            >
              <Plus className="size-4" />
              <span>New Order</span>
            </Button>
          )}
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-5 pb-24 md:px-6 md:py-6 md:pb-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {/* 1. Dashboard */}
          <Link
            href="/"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium",
              isActiveRoute("/")
                ? "text-foreground"
                : "text-muted-foreground"
            )}
          >
            {React.createElement(MAIN_NAVIGATION[0].icon, {
              className: cn(
                "size-5",
                isActiveRoute("/") && "text-brand-gold-deep"
              ),
            })}
            <span>Home</span>
          </Link>

          {/* 2. Orders Picker (Manual Orders vs Shopify Orders) */}
          <button
            type="button"
            onClick={() => setOrdersMenuOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium cursor-pointer active:scale-95 transition-transform",
              isActiveRoute("/orders") || isActiveRoute("/shopify-orders")
                ? "text-foreground"
                : "text-muted-foreground"
            )}
          >
            <ShoppingBag
              className={cn(
                "size-5",
                (isActiveRoute("/orders") ||
                  isActiveRoute("/shopify-orders")) &&
                  "text-brand-gold-deep"
              )}
            />
            <span>Orders</span>
          </button>

          {/* 3. Center Create Order Action */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setCreateOrderOpen(true)}
              aria-label="Create New Order"
              className="flex size-12 -translate-y-2 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md ring-4 ring-background active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="size-6 text-brand-gold" />
            </button>
          </div>

          {/* 4. Customers */}
          <Link
            href="/customers"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium",
              isActiveRoute("/customers")
                ? "text-foreground"
                : "text-muted-foreground"
            )}
          >
            <Users
              className={cn(
                "size-5",
                isActiveRoute("/customers") && "text-brand-gold-deep"
              )}
            />
            <span>Customers</span>
          </Link>

          {/* 5. More Menu */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-muted-foreground cursor-pointer"
          >
            <Menu className="size-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile Orders Picker Bottom Sheet (Manual Orders / Shopify Orders) */}
      <Sheet open={ordersMenuOpen} onOpenChange={setOrdersMenuOpen}>
        <SheetContent side="bottom" className="md:hidden">
          <SheetHeader className="border-b border-border pb-3">
            <SheetTitle className="text-base">Choose Orders</SheetTitle>
            <SheetDescription className="text-xs">
              Select which orders section you want to open.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <Link
              href="/orders"
              onClick={() => setOrdersMenuOpen(false)}
              className={cn(
                "group flex items-center gap-3.5 rounded-2xl border p-4 transition-all active:scale-[0.98]",
                isActiveRoute("/orders")
                  ? "border-[#543825] bg-[#FAF2EE]"
                  : "border-[#D4C3BB] bg-card hover:bg-[#FAF2EE]/70"
              )}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#543825] text-white shadow-sm">
                <ShoppingBag className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground">
                  Manual Orders
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Create &amp; manage manual orders, payments &amp; invoices
                </p>
              </div>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/shopify-orders"
              onClick={() => setOrdersMenuOpen(false)}
              className={cn(
                "group flex items-center gap-3.5 rounded-2xl border p-4 transition-all active:scale-[0.98]",
                isActiveRoute("/shopify-orders")
                  ? "border-[#15803D] bg-[#F0FDF4]"
                  : "border-[#D4C3BB] bg-card hover:bg-[#F0FDF4]/60"
              )}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white shadow-sm">
                <Store className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground">
                  Shopify Orders
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Unfulfilled Shopify queue, 30-day history &amp; tailor sheets
                </p>
              </div>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile "More" Bottom Sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="md:hidden">
          <SheetHeader className="border-b border-border pb-3">
            <SheetTitle>Contessa Collection</SheetTitle>
            <SheetDescription>
              Signed in as {adminName} ({adminEmail})
            </SheetDescription>
          </SheetHeader>
          <div className="overflow-y-auto px-4 py-3 grid grid-cols-2 gap-2.5">
            {mobileMoreNav.map((item) => {
              const Icon = item.icon;
              const active = isActiveRoute(item.href);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border p-3 text-sm font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-secondary/60"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-brand-gold" : "text-muted-foreground"
                    )}
                  />
                  <span className="truncate">
                    {item.shortLabel ?? item.label}
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="border-t border-border px-4 py-3">
            <Button
              type="button"
              variant="outline"
              className="w-full justify-center gap-2 text-destructive border-rose-200 hover:bg-rose-50"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut className="size-4" />
              <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Full Create Order Drawer / Bottom Sheet */}
      <CreateOrderSheet
        open={createOrderOpen}
        onOpenChange={setCreateOrderOpen}
        onSuccess={(orderId) => {
          if (orderId) {
            router.push(`/orders/${orderId}`);
          } else {
            router.refresh();
          }
        }}
      />
    </div>
  );
}
