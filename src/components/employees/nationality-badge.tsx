"use client";

import { getNationalityCode } from "@/lib/nationalities";

export function NationalityDisplay({
  nationality,
  className = "",
}: {
  nationality?: string | null;
  className?: string;
}) {
  const label = nationality?.trim();
  if (!label) return <span>—</span>;

  const code = getNationalityCode(label);
  if (!code) return <span className={className}>{label}</span>;

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://flagcdn.com/w40/${code}.png`}
        alt={`${label} flag`}
        width={18}
        height={13}
        className="inline-block h-[13px] w-[18px] shrink-0 rounded-[2px] border border-black/10 object-cover"
      />
      <span>{label}</span>
    </span>
  );
}
