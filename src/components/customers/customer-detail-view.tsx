"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { formatAED, formatDubaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/crm/empty-state";
import { StatCard } from "@/components/crm/stat-card";
import { StatusBadge } from "@/components/crm/status-badge";
import { CustomerFormSheet } from "@/components/customers/customer-form-sheet";

interface AddressItem {
  id: string;
  label: string | null;
  country: string;
  emirate: string;
  city: string | null;
  area: string | null;
  street: string;
  building: string | null;
  villaFlat: string | null;
  postalCode: string | null;
  instructions: string | null;
  isDefault: boolean;
}

interface OrderHistoryItem {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  currency: string;
  orderedAt: string;
  itemsSummary: string;
}

export interface CustomerProfileData {
  id: string;
  customerCode: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  whatsapp: string | null;
  country: string;
  city: string | null;
  area: string | null;
  notes: string | null;
  sizeGuide?: {
    fileName: string;
    mimeType: string;
    previewUrl: string | null;
    downloadUrl: string | null;
    r2Key?: string | null;
    url?: string | null;
  } | null;
  totalOrders: number;
  totalSpent: number;
  outstandingBalance: number;
  lastOrderDate: string | null;
  createdAt: string;
  updatedAt: string;
  addresses: AddressItem[];
  orders: OrderHistoryItem[];
}

export function CustomerDetailView({
  customer,
}: {
  customer: CustomerProfileData;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [editOpen, setEditOpen] = React.useState(false);
  const [addrOpen, setAddrOpen] = React.useState(false);
  const [savingAddr, setSavingAddr] = React.useState(false);

  const [addrLabel, setAddrLabel] = React.useState("Home");
  const [addrCountry, setAddrCountry] = React.useState(customer.country || "UAE");
  const [addrEmirate, setAddrEmirate] = React.useState(customer.city || "Dubai");
  const [addrArea, setAddrArea] = React.useState(customer.area || "");
  const [addrStreet, setAddrStreet] = React.useState("");
  const [addrBuilding, setAddrBuilding] = React.useState("");
  const [addrInstructions, setAddrInstructions] = React.useState("");
  const [addrDefault, setAddrDefault] = React.useState(false);

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    setSavingAddr(true);
    try {
      const res = await fetch(`/api/customers/${customer.id}/addresses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addrLabel,
          country: addrCountry,
          emirate: addrEmirate,
          city: addrEmirate,
          area: addrArea,
          street: addrStreet,
          building: addrBuilding,
          instructions: addrInstructions,
          isDefault: addrDefault,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Address Failed",
          description: data.error ?? "Unable to save address.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Address Added",
        description: "Delivery address saved to customer profile.",
      });
      setAddrOpen(false);
      setAddrStreet("");
      setAddrBuilding("");
      setAddrInstructions("");
      router.refresh();
    } finally {
      setSavingAddr(false);
    }
  }

  async function handleDeleteAddress(addressId: string) {
    const res = await fetch(
      `/api/customers/${customer.id}/addresses/${addressId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      toast({ tone: "info", title: "Address Removed" });
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Customers</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {customer.fullName}
            </h1>
            {customer.customerCode && (
              <Badge variant="gold" className="font-mono">
                {customer.customerCode}
              </Badge>
            )}
            <Badge variant="secondary">{customer.country}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Customer since {formatDubaiDate(customer.createdAt)} · Last updated{" "}
            {formatDubaiDate(customer.updatedAt)}
          </p>
        </div>

        <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
          <Edit3 className="size-4" />
          <span>Edit Customer</span>
        </Button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          title="Total Orders"
          value={String(customer.totalOrders)}
          icon={ShoppingBag}
          accent
        />
        <StatCard
          title="Total Spending"
          value={formatAED(customer.totalSpent)}
          icon={CreditCard}
        />
        <StatCard
          title="Outstanding"
          value={formatAED(customer.outstandingBalance)}
          icon={CreditCard}
        />
        <StatCard
          title="Last Order"
          value={
            customer.lastOrderDate
              ? formatDubaiDate(customer.lastOrderDate)
              : "—"
          }
          icon={Calendar}
        />
      </div>

      {/* Contact & Notes + Delivery Addresses */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact &amp; Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-2.5">
              <Phone className="size-4 text-muted-foreground shrink-0" />
              <span className="font-mono">{customer.phone}</span>
            </div>
            {customer.whatsapp && (
              <div className="flex items-center gap-2.5">
                <MessageSquare className="size-4 text-emerald-700 shrink-0" />
                <span className="font-mono">{customer.whatsapp}</span>
              </div>
            )}
            {customer.email && (
              <div className="flex items-center gap-2.5">
                <Mail className="size-4 text-muted-foreground shrink-0" />
                <span className="truncate">{customer.email}</span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <MapPin className="size-4 text-muted-foreground shrink-0" />
              <span>
                {[customer.area, customer.city, customer.country]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </div>
            {customer.notes && (
              <div className="mt-3 rounded-xl bg-secondary/60 p-3 text-xs text-foreground">
                <p className="font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Internal Notes
                </p>
                <p className="whitespace-pre-wrap">{customer.notes}</p>
              </div>
            )}
            {customer.sizeGuide && (
              <div className="mt-3 rounded-xl border border-border bg-accent/40 p-3 text-xs space-y-2">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <FileText className="size-4 text-brand-gold-deep shrink-0" />
                  <span className="truncate">
                    Size Guide: {customer.sizeGuide.fileName}
                  </span>
                </div>
                <div className="flex gap-2">
                  {customer.sizeGuide.previewUrl && (
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={customer.sizeGuide.previewUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Eye className="size-3.5" />
                        <span>Preview</span>
                      </a>
                    </Button>
                  )}
                  {customer.sizeGuide.downloadUrl && (
                    <Button asChild size="sm" variant="outline">
                      <a href={customer.sizeGuide.downloadUrl}>
                        <Download className="size-3.5" />
                        <span>Download</span>
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">
              Delivery Addresses ({customer.addresses.length})
            </CardTitle>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setAddrOpen(true)}
            >
              <Plus className="size-4" />
              <span>Add Address</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {customer.addresses.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No delivery addresses saved yet.
              </p>
            ) : (
              customer.addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border p-3.5"
                >
                  <div className="space-y-1 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {addr.label ?? "Address"}
                      </span>
                      {addr.isDefault && (
                        <Badge variant="gold">Default</Badge>
                      )}
                    </div>
                    <p className="text-xs text-foreground">
                      {[addr.building, addr.street, addr.area, addr.emirate, addr.country]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {addr.instructions && (
                      <p className="text-xs text-muted-foreground">
                        Instructions: {addr.instructions}
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() => handleDeleteAddress(addr.id)}
                    title="Delete address"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Order History */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          Order History
        </h2>
        {customer.orders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No Orders for This Customer"
            description="Orders placed by this customer in Part 3 will automatically appear here with totals and statuses."
          />
        ) : (
          <div className="grid gap-3">
            {customer.orders.map((o) => (
              <Link
                key={o.id}
                href={`/orders/${o.id}`}
                className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="transition-all group-hover:border-brand-gold-deep/50 group-hover:bg-accent/25 group-hover:shadow-sm">
                  <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-mono text-xs font-semibold text-foreground group-hover:text-brand-gold-deep transition-colors">
                        {o.orderNumber} · {formatDubaiDate(o.orderedAt)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {o.itemsSummary || "Order items"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status="pending" label={o.status} />
                      <span className="font-mono text-sm font-semibold">
                        {formatAED(o.totalAmount)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground group-hover:border-brand-gold-deep/40 group-hover:text-foreground transition-colors">
                        <Eye className="size-3.5" />
                        <span>View</span>
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <CustomerFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        initialCustomer={customer}
        onSuccess={() => router.refresh()}
      />

      {/* Add Address Sheet */}
      <Sheet open={addrOpen} onOpenChange={setAddrOpen}>
        <SheetContent side="bottom" className="md:max-w-md">
          <SheetHeader className="border-b border-border pb-4">
            <SheetTitle>Add Delivery Address</SheetTitle>
            <SheetDescription>
              Save an additional UAE or GCC delivery address.
            </SheetDescription>
          </SheetHeader>
          <form
            onSubmit={handleAddAddress}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="addr-label">Label</Label>
                  <Input
                    id="addr-label"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Home / Office"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="addr-country">Country</Label>
                  <Select
                    id="addr-country"
                    value={addrCountry}
                    onChange={(e) => setAddrCountry(e.target.value)}
                  >
                    <option value="UAE">UAE</option>
                    <option value="Saudi Arabia">Saudi Arabia</option>
                    <option value="Kuwait">Kuwait</option>
                    <option value="Qatar">Qatar</option>
                    <option value="Bahrain">Bahrain</option>
                    <option value="Oman">Oman</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="addr-emirate">Emirate / City *</Label>
                  <Input
                    id="addr-emirate"
                    required
                    value={addrEmirate}
                    onChange={(e) => setAddrEmirate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="addr-area">Area</Label>
                  <Input
                    id="addr-area"
                    value={addrArea}
                    onChange={(e) => setAddrArea(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="addr-street">Full Street Address *</Label>
                <Input
                  id="addr-street"
                  required
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  placeholder="Street, Villa / Building number"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="addr-building">Building / Villa</Label>
                <Input
                  id="addr-building"
                  value={addrBuilding}
                  onChange={(e) => setAddrBuilding(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="addr-inst">Delivery Instructions</Label>
                <Input
                  id="addr-inst"
                  value={addrInstructions}
                  onChange={(e) => setAddrInstructions(e.target.value)}
                  placeholder="Call before delivery..."
                />
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={addrDefault}
                  onChange={(e) => setAddrDefault(e.target.checked)}
                  className="size-4 accent-primary"
                />
                <span>Set as default delivery address</span>
              </label>
            </div>
            <SheetFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddrOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingAddr}>
                {savingAddr ? "Saving..." : "Save Address"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
