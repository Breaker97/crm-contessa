import { CheckCircle2, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type StatusTone =
  | "paid"
  | "delivered"
  | "completed"
  | "active"
  | "pending"
  | "processing"
  | "tailoring"
  | "shipped"
  | "cancelled"
  | "refunded"
  | "draft"
  | "read_only";

const STATUS_MAP: Record<
  StatusTone,
  {
    label: string;
    variant: "success" | "warning" | "info" | "danger" | "secondary" | "gold";
    dotClass: string;
    icon?: LucideIcon;
    iconClass?: string;
  }
> = {
  paid: {
    label: "Paid",
    variant: "success",
    dotClass: "bg-emerald-600",
  },
  delivered: {
    label: "Delivered",
    variant: "success",
    dotClass: "bg-emerald-600",
  },
  completed: {
    label: "Completed",
    variant: "success",
    dotClass: "bg-emerald-600",
  },
  active: {
    label: "Active",
    variant: "success",
    dotClass: "bg-emerald-600",
    icon: CheckCircle2,
    iconClass: "size-3 shrink-0 text-emerald-600",
  },
  pending: {
    label: "Pending",
    variant: "warning",
    dotClass: "bg-amber-600",
  },
  processing: {
    label: "Processing",
    variant: "warning",
    dotClass: "bg-amber-600",
  },
  tailoring: {
    label: "In Tailoring",
    variant: "gold",
    dotClass: "bg-brand-gold",
  },
  shipped: {
    label: "Shipped",
    variant: "info",
    dotClass: "bg-sky-600",
  },
  cancelled: {
    label: "Cancelled",
    variant: "danger",
    dotClass: "bg-rose-600",
  },
  refunded: {
    label: "Refunded",
    variant: "danger",
    dotClass: "bg-rose-600",
  },
  draft: {
    label: "Draft",
    variant: "secondary",
    dotClass: "bg-muted-foreground",
  },
  read_only: {
    label: "Read-Only Sync",
    variant: "gold",
    dotClass: "bg-brand-gold",
  },
};

export function StatusBadge({
  status,
  label,
}: {
  status: StatusTone;
  label?: string;
}) {
  const config = STATUS_MAP[status];
  const Icon = config.icon;
  return (
    <Badge variant={config.variant}>
      {Icon ? (
        <Icon className={config.iconClass} strokeWidth={2.25} aria-hidden="true" />
      ) : (
        <span className={`size-1.5 rounded-full ${config.dotClass}`} />
      )}
      {label ?? config.label}
    </Badge>
  );
}
