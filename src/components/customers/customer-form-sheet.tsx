"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import type { DuplicateMatch } from "@/lib/services/customer.service";
import { Button } from "@/components/ui/button";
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
import { ErrorMessage } from "@/components/crm/form-field";

interface CustomerFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  initialCustomer?: {
    id: string;
    fullName: string;
    phone: string;
    secondaryPhone?: string | null;
    email: string | null;
    whatsapp: string | null;
    country: string;
    city: string | null;
    area: string | null;
    notes: string | null;
    sizeGuide?: {
      r2Key?: string | null;
      url?: string | null;
      fileName: string;
      mimeType: string;
    } | null;
  };
}

export function CustomerFormSheet({
  open,
  onOpenChange,
  onSuccess,
  initialCustomer,
}: CustomerFormSheetProps) {
  const { toast } = useToast();
  const isEdit = Boolean(initialCustomer);

  const [fullName, setFullName] = React.useState(
    initialCustomer?.fullName ?? ""
  );
  const [phone, setPhone] = React.useState(initialCustomer?.phone ?? "+971 ");
  const [secondaryPhone, setSecondaryPhone] = React.useState(
    initialCustomer?.secondaryPhone ?? ""
  );
  const [whatsapp, setWhatsapp] = React.useState(
    initialCustomer?.whatsapp ?? ""
  );
  const [email, setEmail] = React.useState(initialCustomer?.email ?? "");
  const [country, setCountry] = React.useState(
    initialCustomer?.country ?? "UAE"
  );
  const [city, setCity] = React.useState(initialCustomer?.city ?? "Dubai");
  const [area, setArea] = React.useState(initialCustomer?.area ?? "");
  const [street, setStreet] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [notes, setNotes] = React.useState(initialCustomer?.notes ?? "");
  const [sizeGuide, setSizeGuide] = React.useState<{
    r2Key?: string | null;
    url?: string | null;
    fileName: string;
    mimeType: string;
  } | null>(initialCustomer?.sizeGuide ?? null);
  const [uploadingGuide, setUploadingGuide] = React.useState(false);

  const [duplicates, setDuplicates] = React.useState<DuplicateMatch[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Live duplicate check when phone, whatsapp, or email changes
  React.useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      const digits = phone.replace(/\D/g, "");
      if (digits.length < 7 && !email.includes("@")) {
        setDuplicates([]);
        return;
      }
      try {
        const res = await fetch("/api/customers/check-duplicates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone,
            whatsapp,
            email,
            excludeId: initialCustomer?.id,
          }),
        });
        const data = await res.json();
        setDuplicates(data.duplicates ?? []);
      } catch {
        // Ignore background check error
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [open, phone, whatsapp, email, initialCustomer?.id]);

  async function submitCustomer(allowDuplicateOverride = false) {
    setError(null);
    setSaving(true);

    try {
      const url = isEdit
        ? `/api/customers/${initialCustomer!.id}`
        : "/api/customers";
      const method = isEdit ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        fullName,
        phone,
        secondaryPhone,
        whatsapp,
        email,
        country,
        city,
        area,
        notes,
        sizeGuide,
      };

      if (!isEdit) {
        payload.allowDuplicateOverride = allowDuplicateOverride;
        if (street.trim().length >= 2) {
          payload.initialAddress = {
            label: "Primary",
            country,
            emirate: city || country,
            city,
            area,
            street,
            instructions,
            isDefault: true,
          };
        }
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.status === 409 && data.code === "DUPLICATE_REVIEW_REQUIRED") {
        setDuplicates(data.duplicates ?? []);
        setError(
          "A customer with this phone or email already exists. Review matches below before saving."
        );
        return;
      }

      if (!res.ok) {
        setError(data.error ?? "Unable to save customer.");
        return;
      }

      toast({
        tone: "success",
        title: isEdit ? "Customer Updated" : "Customer Created",
        description: `${fullName} saved to Contessa CRM.`,
      });
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while saving customer.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-lg">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <UserPlus className="size-4" />
            </span>
            <div>
              <SheetTitle>
                {isEdit ? "Edit Customer" : "Add New Customer"}
              </SheetTitle>
              <SheetDescription>
                Independent Contessa Collection customer record.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitCustomer(false);
          }}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <ErrorMessage message={error} />

            {/* Duplicate Review Banner */}
            {duplicates.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="size-4 shrink-0 text-amber-700" />
                  <span>Possible Duplicate Customer(s) Found</span>
                </div>
                <div className="space-y-1.5">
                  {duplicates.map((dup) => (
                    <div
                      key={dup.id}
                      className="flex items-center justify-between rounded-lg bg-white/80 px-3 py-2 text-xs border border-amber-200"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          {dup.fullName}{" "}
                          <span className="font-mono text-[11px] text-muted-foreground">
                            ({dup.customerCode ?? "CRM"})
                          </span>
                        </p>
                        <p className="text-muted-foreground truncate">
                          {dup.phone}
                          {dup.email ? ` · ${dup.email}` : ""}
                        </p>
                      </div>
                      <Link
                        href={`/customers/${dup.id}`}
                        className="inline-flex items-center gap-1 font-medium text-brand-gold-deep hover:underline shrink-0 ml-2"
                      >
                        <span>View</span>
                        <ExternalLink className="size-3" />
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cust-name">Full Name *</Label>
              <Input
                id="cust-name"
                required
                placeholder="e.g. Mariam Al Maktoum"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cust-phone">Primary Mobile *</Label>
                <Input
                  id="cust-phone"
                  type="tel"
                  required
                  placeholder="+971 50 123 4567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cust-sec-phone">Secondary Mobile</Label>
                <Input
                  id="cust-sec-phone"
                  type="tel"
                  placeholder="Optional secondary number"
                  value={secondaryPhone}
                  onChange={(e) => setSecondaryPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cust-wa">WhatsApp Number</Label>
              <Input
                id="cust-wa"
                type="tel"
                placeholder="Same as primary mobile if blank"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cust-email">Email</Label>
              <Input
                id="cust-email"
                type="email"
                placeholder="customer@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="cust-country">Country</Label>
                <Select
                  id="cust-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                >
                  <option value="UAE">UAE</option>
                  <option value="Saudi Arabia">Saudi Arabia</option>
                  <option value="Kuwait">Kuwait</option>
                  <option value="Qatar">Qatar</option>
                  <option value="Bahrain">Bahrain</option>
                  <option value="Oman">Oman</option>
                  <option value="Other">Other</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cust-city">City / Emirate</Label>
                <Input
                  id="cust-city"
                  placeholder="Dubai"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cust-area">Area</Label>
                <Input
                  id="cust-area"
                  placeholder="Jumeirah 1"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                />
              </div>
            </div>

            {!isEdit && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="cust-street">
                    Full Delivery Address (Optional)
                  </Label>
                  <Input
                    id="cust-street"
                    placeholder="Villa / Building, Street name"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cust-inst">
                    Additional Delivery Instructions
                  </Label>
                  <Input
                    id="cust-inst"
                    placeholder="Call upon arrival, security gate code..."
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cust-notes">Internal Notes</Label>
              <textarea
                id="cust-notes"
                rows={3}
                placeholder="VIP client, preferred abaya length 54, fabric notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              />
            </div>

            {/* Optional Size Guide Upload */}
            <div className="space-y-1.5">
              <Label>Size Guide / Measurements (Optional)</Label>
              {sizeGuide ? (
                <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5 text-xs">
                  <span className="flex items-center gap-2 font-medium text-foreground truncate">
                    <FileText className="size-4 text-brand-gold-deep shrink-0" />
                    <span className="truncate">{sizeGuide.fileName}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSizeGuide(null)}
                    className="text-muted-foreground hover:text-destructive ml-2 cursor-pointer"
                    aria-label="Remove size guide"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 py-3 text-xs text-muted-foreground hover:border-brand-gold hover:text-foreground">
                  <Upload className="size-4" />
                  <span>
                    {uploadingGuide
                      ? "Uploading..."
                      : "Upload Size Guide (PDF, JPG, PNG · optional)"}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    disabled={uploadingGuide}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingGuide(true);
                      setError(null);
                      try {
                        const fd = new FormData();
                        fd.append("file", file);
                        const res = await fetch(
                          "/api/uploads/customer-size-guide",
                          { method: "POST", body: fd }
                        );
                        const data = await res.json();
                        if (!res.ok) {
                          setError(data.error ?? "Unable to upload size guide.");
                          return;
                        }
                        setSizeGuide({
                          r2Key: data.r2Key,
                          url: data.url,
                          fileName: data.fileName,
                          mimeType: data.mimeType,
                        });
                      } catch {
                        setError("Network error during upload.");
                      } finally {
                        setUploadingGuide(false);
                        e.target.value = "";
                      }
                    }}
                  />
                </label>
              )}
            </div>
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            {!isEdit && duplicates.length > 0 && (
              <Button
                type="button"
                variant="gold"
                disabled={saving}
                onClick={() => submitCustomer(true)}
              >
                Save Anyway
              </Button>
            )}
            <Button type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Create Customer"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
