import { type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  accent?: boolean;
  className?: string;
}

export function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  accent = false,
  className,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "transition-shadow hover:shadow-sm",
        accent && "border-brand-gold/40 bg-accent/40",
        className
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {title}
            </p>
            <p className="text-2xl font-semibold tracking-tight text-foreground truncate">
              {value}
            </p>
          </div>
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl border",
              accent
                ? "border-brand-gold/30 bg-brand-gold/10 text-brand-gold-deep"
                : "border-border bg-secondary/70 text-foreground"
            )}
          >
            <Icon className="size-5" />
          </div>
        </div>
        {hint && (
          <p className="mt-2.5 text-xs text-muted-foreground">{hint}</p>
        )}
      </CardContent>
    </Card>
  );
}
