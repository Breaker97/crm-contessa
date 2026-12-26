"use client";

import { Calendar } from "lucide-react";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";

interface DateRangeFilterProps {
  from: string;
  to: string;
  onFromChange: (val: string) => void;
  onToChange: (val: string) => void;
}

export function DateRangeFilter({
  from,
  to,
  onFromChange,
  onToChange,
}: DateRangeFilterProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="date-from" className="flex items-center gap-1.5 text-xs">
          <Calendar className="size-3.5 text-muted-foreground" />
          From Date
        </Label>
        <DateInput id="date-from" value={from} onChange={onFromChange} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="date-to" className="flex items-center gap-1.5 text-xs">
          <Calendar className="size-3.5 text-muted-foreground" />
          To Date
        </Label>
        <DateInput id="date-to" value={to} onChange={onToChange} />
      </div>
    </div>
  );
}
