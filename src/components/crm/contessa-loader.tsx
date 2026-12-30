import Image from "next/image";

export function ContessaLogoPulse({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={
        compact
          ? "flex flex-col items-center justify-center gap-2 py-3"
          : "flex flex-col items-center justify-center gap-3 py-8"
      }
    >
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className={
            compact
              ? "absolute size-14 rounded-full bg-[#b59260]/12 animate-ping"
              : "absolute size-20 rounded-full bg-[#b59260]/12 animate-ping"
          }
          style={{ animationDuration: "1.6s" }}
        />
        <Image
          src="/logo/logo.png"
          alt="Contessa Collection"
          width={compact ? 116 : 152}
          height={compact ? 40 : 52}
          priority
          className="relative h-auto w-auto max-h-12 object-contain animate-logo-breathe"
        />
      </div>

      <div className="h-0.5 w-28 overflow-hidden rounded-full bg-[#ece4d9]">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#b59260]/40 via-[#b59260] to-[#543825] animate-progress-sweep" />
      </div>
    </div>
  );
}

export function ContessaPageSkeleton() {
  return (
    <div className="relative min-h-[70vh] space-y-4">
      {/* Centered Animated Logo Overlay */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#faf8f5]/75 backdrop-blur-[2px] pointer-events-none">
        <ContessaLogoPulse />
      </div>

      {/* Header skeleton */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="skeleton-shimmer h-6 w-40 rounded-lg" />
          <div className="skeleton-shimmer h-3.5 w-56 max-w-full rounded-md" />
        </div>
        <div className="flex gap-2">
          <div className="skeleton-shimmer h-9 w-28 rounded-xl" />
          <div className="skeleton-shimmer h-9 w-32 rounded-xl" />
        </div>
      </div>

      {/* Stat cards skeleton */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="skeleton-shimmer h-20 rounded-2xl border border-[#e6e0d8]/70" />
        <div className="skeleton-shimmer h-20 rounded-2xl border border-[#e6e0d8]/70" />
        <div className="skeleton-shimmer h-20 rounded-2xl border border-[#e6e0d8]/70" />
        <div className="skeleton-shimmer h-20 rounded-2xl border border-[#e6e0d8]/70" />
      </div>

      {/* Search / filter bar skeleton */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="skeleton-shimmer h-10 flex-1 rounded-xl sm:max-w-sm" />
        <div className="skeleton-shimmer h-10 w-32 rounded-xl" />
      </div>

      {/* List / table rows skeleton */}
      <div className="space-y-2.5">
        <div className="skeleton-shimmer h-16 rounded-2xl border border-[#e6e0d8]/60" />
        <div className="skeleton-shimmer h-16 rounded-2xl border border-[#e6e0d8]/60" />
        <div className="skeleton-shimmer h-16 rounded-2xl border border-[#e6e0d8]/60" />
        <div className="skeleton-shimmer h-16 rounded-2xl border border-[#e6e0d8]/60" />
      </div>
    </div>
  );
}
