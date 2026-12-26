import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Shirt,
  CreditCard,
  Truck,
  RotateCcw,
  BarChart3,
  MessageSquare,
  Settings,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  id: string;
  label: string;
  shortLabel?: string;
  href: string;
  icon: LucideIcon;
  description: string;
  group: "core" | "operations" | "insights";
}

export const MAIN_NAVIGATION: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
    description: "Daily overview, revenue, and pending fulfillment.",
    group: "core",
  },
  {
    id: "orders",
    label: "Orders",
    href: "/orders",
    icon: ShoppingBag,
    description: "Standalone abaya & dress orders, tailoring, and invoices.",
    group: "core",
  },
  {
    id: "customers",
    label: "Customers",
    href: "/customers",
    icon: Users,
    description: "UAE & GCC client profiles, measurements, and order history.",
    group: "core",
  },
  {
    id: "products",
    label: "Products",
    href: "/products",
    icon: Shirt,
    description: "Product catalogue, variants, pricing, and stock.",
    group: "core",
  },
  {
    id: "payments",
    label: "Payments",
    href: "/payments",
    icon: CreditCard,
    description: "COD, bank transfers, payment links, and VAT records.",
    group: "operations",
  },
  {
    id: "shipping",
    label: "Shipping",
    href: "/shipping",
    icon: Truck,
    description: "UAE & GCC courier dispatch, AWBs, and delivery tracking.",
    group: "operations",
  },
  {
    id: "returns",
    label: "Returns & Exchanges",
    shortLabel: "Returns",
    href: "/returns",
    icon: RotateCcw,
    description: "Alterations, size exchanges, cancellations, and refunds.",
    group: "operations",
  },
  {
    id: "employees",
    label: "Employees",
    href: "/employees",
    icon: UserCheck,
    description: "Staff profiles, salaries, banking, and employee documents.",
    group: "operations",
  },
  {
    id: "analytics",
    label: "Analytics & Reports",
    shortLabel: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    description: "Sales performance, collection demand, and UAE VAT reports.",
    group: "insights",
  },
  {
    id: "communications",
    label: "Communications",
    shortLabel: "Messages",
    href: "/communications",
    icon: MessageSquare,
    description: "WhatsApp, email templates, and customer message logs.",
    group: "insights",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Store profile, Shopify read-only sync, R2 storage, and security.",
    group: "insights",
  },
];

export const MOBILE_PRIMARY_NAV_IDS = [
  "dashboard",
  "orders",
  "customers",
] as const;
