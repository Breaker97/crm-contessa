"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  collapsed?: boolean;
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  imageOnly?: boolean;
  inverted?: boolean;
  plain?: boolean;
  stacked?: boolean;
  className?: string;
}

/**
 * Contessa Collection brand mark.
 * Automatically renders `public/logo.png` when present, and falls back
 * cleanly to the Contessa serif monogram if no image file is provided yet.
 */
export function BrandLogo({
  collapsed = false,
  size = "md",
  showSubtitle = true,
  imageOnly = false,
  inverted = false,
  plain = false,
  stacked = false,
  className,
}: BrandLogoProps) {
  const [imageError, setImageError] = React.useState(false);

  const isHero = size === "lg";
  const boxSize =
    imageOnly && !collapsed
      ? "h-11 w-40 text-base"
      : stacked
        ? size === "sm"
          ? "h-7 w-28"
          : "h-10 w-36"
        : size === "sm"
          ? "h-10 w-12 rounded-xl text-sm"
          : isHero
            ? "h-20 w-48 rounded-2xl text-2xl px-3"
            : "h-11 w-14 rounded-xl text-base";

  const imgW =
    imageOnly && !collapsed
      ? 160
      : stacked
        ? 144
        : size === "sm"
          ? 48
          : isHero
            ? 192
            : 56;
  const imgH = stacked ? 28 : size === "sm" ? 40 : isHero ? 80 : 44;

  return (
    <div
      className={cn(
        "flex overflow-hidden",
        stacked
          ? "flex-col items-center justify-center gap-0.5 text-center"
          : "items-center gap-3",
        className
      )}
    >
      {!imageError ? (
        <div
          className={cn(
            "relative flex shrink-0 items-center justify-center overflow-hidden",
            inverted || plain
              ? "bg-transparent border-0 shadow-none"
              : "border border-border/80 bg-white shadow-2xs",
            boxSize
          )}
        >
          <Image
            src="/logo/logo.png"
            alt="Contessa Collection"
            width={imgW}
            height={imgH}
            className={cn(
              "size-full object-contain",
              inverted ? "brightness-0 invert p-0" : plain ? "p-0" : "p-1"
            )}
            onError={() => setImageError(true)}
            priority
          />
        </div>
      ) : (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center bg-primary font-serif font-semibold tracking-wider text-primary-foreground",
            boxSize
          )}
        >
          CC
        </span>
      )}

      {!collapsed && !imageOnly && (
        <div className={cn("min-w-0 leading-tight", stacked && "text-center")}>
          {stacked ? (
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground whitespace-nowrap">
              Contessa Collection CRM
            </p>
          ) : (
            <>
              <p
                className={cn(
                  "font-serif font-semibold tracking-wide text-foreground truncate",
                  size === "sm"
                    ? "text-sm"
                    : size === "lg"
                      ? "text-2xl"
                      : "text-base"
                )}
              >
                CONTESSA
              </p>
              {showSubtitle && (
                <p
                  className={cn(
                    "uppercase text-muted-foreground truncate",
                    size === "sm"
                      ? "text-[9px] tracking-[0.18em]"
                      : "text-[10px] tracking-[0.2em]"
                  )}
                >
                  Collection CRM
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
