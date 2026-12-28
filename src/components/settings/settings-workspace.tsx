"use client";

import * as React from "react";
import {
  Bell,
  Building2,
  Coins,
  CreditCard,
  FileText,
  Globe,
  HardDrive,
  Lock,
  Mail,
  MessageSquare,
  Save,
  Store,
} from "lucide-react";
import type { AllSettingsSnapshot } from "@/lib/services/settings.service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/crm/status-badge";

interface SettingsWorkspaceProps {
  initialSettings: AllSettingsSnapshot;
  infraStatus: {
    database: boolean;
    redis: boolean;
    r2Configured: boolean;
    r2Bucket: string;
  };
  adminEmail: string;
}

type TabKey =
  | "general"
  | "company"
  | "currency"
  | "invoice"
  | "integrations"
  | "notifications"
  | "security";

export function SettingsWorkspace({
  initialSettings,
  infraStatus,
  adminEmail,
}: SettingsWorkspaceProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = React.useState<TabKey>("general");
  const [saving, setSaving] = React.useState(false);

  // 1. General
  const [timezone, setTimezone] = React.useState(
    String(initialSettings.general.timezone ?? "Asia/Dubai")
  );
  const [defaultLanguage, setDefaultLanguage] = React.useState(
    String(initialSettings.general.defaultLanguage ?? "en")
  );
  const [orderPrefix, setOrderPrefix] = React.useState(
    String(initialSettings.general.orderPrefix ?? "CC-")
  );

  // 2. Company
  const [brandName, setBrandName] = React.useState(
    String(initialSettings.company.brandName ?? "Contessa Collection LLC")
  );
  const [trnNumber, setTrnNumber] = React.useState(
    String(initialSettings.company.trnNumber ?? "")
  );
  const [companyPhone, setCompanyPhone] = React.useState(
    String(initialSettings.company.phone ?? "")
  );
  const [companyEmail, setCompanyEmail] = React.useState(
    String(initialSettings.company.email ?? "")
  );
  const [companyAddress, setCompanyAddress] = React.useState(
    String(initialSettings.company.address ?? "Ajman, United Arab Emirates")
  );

  // 3. Currency & VAT
  const [vatRatePercent, setVatRatePercent] = React.useState(
    String(initialSettings.currency.vatRatePercent ?? 5)
  );
  const [vatIncludedInPrices, setVatIncludedInPrices] = React.useState(
    Boolean(initialSettings.currency.vatIncludedInPrices ?? true)
  );

  // 4. Invoice
  const [invoicePrefix, setInvoicePrefix] = React.useState(
    String(initialSettings.invoice.invoicePrefix ?? "CC-INV-")
  );
  const [footerNote, setFooterNote] = React.useState(
    String(
      initialSettings.invoice.footerNote ??
        "Thank you for choosing Contessa Collection LLC."
    )
  );

  // 10. Notifications
  const [notifyOnNewOrder, setNotifyOnNewOrder] = React.useState(
    Boolean(initialSettings.notifications.notifyOnNewOrder ?? true)
  );
  const [notifyOnPaymentReceived, setNotifyOnPaymentReceived] = React.useState(
    Boolean(initialSettings.notifications.notifyOnPaymentReceived ?? true)
  );
  const [notifyOnShipmentDispatched, setNotifyOnShipmentDispatched] =
    React.useState(
      Boolean(initialSettings.notifications.notifyOnShipmentDispatched ?? true)
    );
  const [notifyOnReturnRequested, setNotifyOnReturnRequested] = React.useState(
    Boolean(initialSettings.notifications.notifyOnReturnRequested ?? true)
  );

  // Integrations state removed from UI — configured exclusively via .env

  // Security: Change Password
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  async function saveSection(
    section: "general" | "company" | "currency" | "invoice" | "notifications",
    data: Record<string, unknown>
  ) {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, data }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Save Failed",
          description: json.error ?? "Unable to save settings.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Settings Saved",
        description: `Updated ${section} configuration in PostgreSQL.`,
      });
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Could not reach server.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({
        tone: "error",
        title: "Passwords Do Not Match",
        description: "New password and confirmation must match.",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Password Update Failed",
          description: json.error ?? "Unable to update password.",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({
        tone: "success",
        title: "Password Updated",
        description: "Your administrator password has been changed.",
      });
    } finally {
      setSaving(false);
    }
  }

  const tabs: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "general", label: "General", icon: Globe },
    { key: "company", label: "Company", icon: Building2 },
    { key: "currency", label: "Currency", icon: Coins },
    { key: "invoice", label: "Invoices", icon: FileText },
    { key: "integrations", label: "Integrations & R2", icon: Store },
    { key: "notifications", label: "Notifications", icon: Bell },
    { key: "security", label: "Security", icon: Lock },
  ];

  return (
    <div className="space-y-5">
      {/* Horizontal scrollable tab bar on mobile, wrapped pills on desktop */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              }`}
            >
              <Icon className="size-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. General Settings */}
      {activeTab === "general" && (
        <Card>
          <CardHeader>
            <CardTitle>General Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="set-tz">Timezone</Label>
                <Input
                  id="set-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-lang">Default Language</Label>
                <Select
                  id="set-lang"
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value)}
                >
                  <option value="en">English (en)</option>
                  <option value="ar">Arabic (ar)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-prefix">CRM Order Prefix</Label>
                <Input
                  id="set-prefix"
                  value={orderPrefix}
                  onChange={(e) => setOrderPrefix(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveSection("general", {
                    timezone,
                    defaultLanguage,
                    orderPrefix,
                  })
                }
              >
                <Save className="size-4" />
                <span>Save General Settings</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 2. Company Details */}
      {activeTab === "company" && (
        <Card>
          <CardHeader>
            <CardTitle>Company Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="co-name">Legal Brand Name</Label>
                <Input
                  id="co-name"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="co-trn">UAE TRN (Tax Registration)</Label>
                <Input
                  id="co-trn"
                  placeholder="100XXXXXXXXXXXX"
                  value={trnNumber}
                  onChange={(e) => setTrnNumber(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="co-phone">Business Phone</Label>
                <Input
                  id="co-phone"
                  placeholder="+971 50 000 0000"
                  value={companyPhone}
                  onChange={(e) => setCompanyPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="co-email">Support Email</Label>
                <Input
                  id="co-email"
                  type="email"
                  placeholder="concierge@contessacollection.com"
                  value={companyEmail}
                  onChange={(e) => setCompanyEmail(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-addr">Atelier / Business Address</Label>
              <Input
                id="co-addr"
                value={companyAddress}
                onChange={(e) => setCompanyAddress(e.target.value)}
              />
            </div>
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveSection("company", {
                    brandName,
                    trnNumber,
                    phone: companyPhone,
                    email: companyEmail,
                    address: companyAddress,
                  })
                }
              >
                <Save className="size-4" />
                <span>Save Company Details</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. Currency & UAE VAT */}
      {activeTab === "currency" && (
        <Card>
          <CardHeader>
            <CardTitle>Currency &amp; UAE VAT</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cur-code">Default Currency</Label>
                <Input id="cur-code" value="AED (UAE Dirham)" disabled />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cur-vat">VAT Rate (%)</Label>
                <Input
                  id="cur-vat"
                  type="number"
                  min="0"
                  max="25"
                  step="0.5"
                  value={vatRatePercent}
                  onChange={(e) => setVatRatePercent(e.target.value)}
                />
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={vatIncludedInPrices}
                onChange={(e) => setVatIncludedInPrices(e.target.checked)}
                className="size-4 rounded border-input accent-primary"
              />
              <span>Product prices include 5% UAE VAT</span>
            </label>
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveSection("currency", {
                    defaultCurrency: "AED",
                    vatRatePercent: Number(vatRatePercent),
                    vatIncludedInPrices,
                  })
                }
              >
                <Save className="size-4" />
                <span>Save Currency Settings</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 4. Invoice Configuration */}
      {activeTab === "invoice" && (
        <Card>
          <CardHeader>
            <CardTitle>Invoice Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="inv-prefix">Invoice Number Prefix</Label>
                <Input
                  id="inv-prefix"
                  value={invoicePrefix}
                  onChange={(e) => setInvoicePrefix(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-footer">Invoice Footer Note</Label>
                <Input
                  id="inv-footer"
                  value={footerNote}
                  onChange={(e) => setFooterNote(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveSection("invoice", {
                    invoicePrefix,
                    footerNote,
                    autoGenerateOnConfirm: true,
                  })
                }
              >
                <Save className="size-4" />
                <span>Save Invoice Settings</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 5-9. Integrations & Storage (Read-Only .env Status) */}
      {activeTab === "integrations" && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Store className="size-4 text-brand-gold-deep" />
                Shopify (Read-Only Products)
              </CardTitle>
              <StatusBadge
                status={
                  initialSettings.integrations.shopify?.isEnabled
                    ? "active"
                    : "draft"
                }
                label={
                  initialSettings.integrations.shopify?.isEnabled
                    ? "Configured in .env"
                    : "Not Configured"
                }
              />
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Managed via <code className="font-mono text-xs">.env</code>{" "}
              (<code className="font-mono text-xs">SHOPIFY_STORE_DOMAIN</code>,{" "}
              <code className="font-mono text-xs">SHOPIFY_CLIENT_ID</code>,{" "}
              <code className="font-mono text-xs">SHOPIFY_CLIENT_SECRET</code>).
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="size-4 text-brand-gold-deep" />
                Email Integration
              </CardTitle>
              <StatusBadge
                status={
                  initialSettings.integrations.email?.isEnabled
                    ? "active"
                    : "draft"
                }
                label={
                  initialSettings.integrations.email?.isEnabled
                    ? "Configured in .env"
                    : "Part 8"
                }
              />
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Managed via <code className="font-mono text-xs">.env</code>{" "}
              (<code className="font-mono text-xs">EMAIL_FROM_ADDRESS</code>,{" "}
              <code className="font-mono text-xs">EMAIL_API_KEY</code>).
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="size-4 text-brand-gold-deep" />
                WhatsApp Integration
              </CardTitle>
              <StatusBadge
                status={
                  initialSettings.integrations.whatsapp?.isEnabled
                    ? "active"
                    : "draft"
                }
                label={
                  initialSettings.integrations.whatsapp?.isEnabled
                    ? "Configured in .env"
                    : "Part 8"
                }
              />
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Managed via <code className="font-mono text-xs">.env</code>{" "}
              (<code className="font-mono text-xs">WHATSAPP_PHONE_NUMBER_ID</code>,{" "}
              <code className="font-mono text-xs">WHATSAPP_ACCESS_TOKEN</code>).
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="size-4 text-brand-gold-deep" />
                Payment &amp; R2 Storage
              </CardTitle>
              <StatusBadge
                status={infraStatus.r2Configured ? "active" : "draft"}
                label={infraStatus.r2Configured ? "R2 Ready" : "Env Managed"}
              />
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm text-muted-foreground">
              <p>
                Payment &amp; Cloudflare R2 credentials are managed exclusively
                in <code className="font-mono text-xs">.env</code>.
              </p>
              <p className="flex items-center gap-1.5 text-xs">
                <HardDrive className="size-3.5" />
                Bucket: <code className="font-mono">{infraStatus.r2Bucket}</code>
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 10. Notification Settings */}
      {activeTab === "notifications" && (
        <Card>
          <CardHeader>
            <CardTitle>Notification Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                label: "Notify on new order created",
                checked: notifyOnNewOrder,
                onChange: setNotifyOnNewOrder,
              },
              {
                label: "Notify when payment is received",
                checked: notifyOnPaymentReceived,
                onChange: setNotifyOnPaymentReceived,
              },
              {
                label: "Notify when shipment is dispatched",
                checked: notifyOnShipmentDispatched,
                onChange: setNotifyOnShipmentDispatched,
              },
              {
                label: "Notify on return or exchange request",
                checked: notifyOnReturnRequested,
                onChange: setNotifyOnReturnRequested,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-border p-3.5 text-sm cursor-pointer hover:bg-secondary/40"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="size-4 accent-primary"
                />
              </label>
            ))}
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveSection("notifications", {
                    notifyOnNewOrder,
                    notifyOnPaymentReceived,
                    notifyOnShipmentDispatched,
                    notifyOnReturnRequested,
                  })
                }
              >
                <Save className="size-4" />
                <span>Save Notification Preferences</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Administrator Security & Password Change */}
      {activeTab === "security" && (
        <Card>
          <CardHeader>
            <CardTitle>Administrator Security ({adminEmail})</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
              <div className="space-y-1.5">
                <Label htmlFor="cur-pw">Current Password</Label>
                <Input
                  id="cur-pw"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-pw">New Password (min 10 chars)</Label>
                <Input
                  id="new-pw"
                  type="password"
                  required
                  minLength={10}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conf-pw">Confirm New Password</Label>
                <Input
                  id="conf-pw"
                  type="password"
                  required
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={saving}>
                <Lock className="size-4" />
                <span>Update Administrator Password</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
