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
      <div
        className={
          compact
            ? "relative flex size-28 items-center justify-center"
            : "relative flex size-36 items-center justify-center"
        }
      >
        {/* Outer soft luxury ring */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-[#c8a96e]/25 bg-white/75 shadow-[0_8px_32px_rgba(181,146,96,0.14)] backdrop-blur-sm"
        />
        {/* Smooth spinning gold arc */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#b59260] border-r-[#d4b882]/70 animate-spin"
          style={{ animationDuration: "1.35s" }}
        />
        {/* Inner gentle counter-rotating shimmer arc */}
        <div
          aria-hidden="true"
          className="absolute inset-2 rounded-full border border-transparent border-b-[#543825]/30 animate-spin"
          style={{ animationDuration: "2.2s", animationDirection: "reverse" }}
        />
        {/* Breathing Contessa logo */}
        <Image
          src="/logo/logo.png"
          alt="Contessa Collection"
          width={compact ? 84 : 108}
          height={compact ? 30 : 38}
          priority
          className="relative z-10 h-auto w-auto max-h-10 object-contain animate-logo-breathe"
        />
      </div>

      {/* Subtle gold pulsing dots */}
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span
          className="size-1.5 rounded-full bg-[#b59260] animate-bounce"
          style={{ animationDuration: "0.95s", animationDelay: "0ms" }}
        />
        <span
          className="size-1.5 rounded-full bg-[#c8a96e] animate-bounce"
          style={{ animationDuration: "0.95s", animationDelay: "160ms" }}
        />
        <span
          className="size-1.5 rounded-full bg-[#543825]/70 animate-bounce"
          style={{ animationDuration: "0.95s", animationDelay: "320ms" }}
        />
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
