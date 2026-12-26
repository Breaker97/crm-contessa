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
  className,
}: BrandLogoProps) {
  const [imageError, setImageError] = React.useState(false);

  const isHero = size === "lg";
  const boxSize =
    imageOnly && !collapsed
      ? "h-11 w-40 text-base"
      : size === "sm"
        ? "h-10 w-12 rounded-xl text-sm"
        : isHero
          ? "h-20 w-48 rounded-2xl text-2xl px-3"
          : "h-11 w-14 rounded-xl text-base";

  const imgW = imageOnly && !collapsed ? 160 : size === "sm" ? 48 : isHero ? 192 : 56;
  const imgH = size === "sm" ? 40 : isHero ? 80 : 44;

  return (
    <div className={cn("flex items-center gap-3 overflow-hidden", className)}>
      {!imageError ? (
        <div
          className={cn(
            "relative flex shrink-0 items-center justify-center overflow-hidden",
            inverted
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
              inverted ? "brightness-0 invert p-0" : "p-1"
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
        <div className="min-w-0 leading-tight">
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
        </div>
      )}
    </div>
  );
}
