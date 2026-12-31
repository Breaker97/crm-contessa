import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Shirt,
  BarChart3,
  MessageSquare,
  Settings,
  Store,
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
    label: "Manual Orders",
    shortLabel: "Manual",
    href: "/orders",
    icon: ShoppingBag,
    description: "Manually created abaya & dress orders, tailoring, and invoices.",
    group: "core",
  },
  {
    id: "shopify-orders",
    label: "Shopify Orders",
    shortLabel: "Shopify",
    href: "/shopify-orders",
    icon: Store,
    description: "Read-only unfulfilled Shopify orders queue (30-day fulfilled history).",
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
