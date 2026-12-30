"use client";

import * as React from "react";
import { FileText } from "lucide-react";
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

interface CreateTemplateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CreateTemplateSheet({
  open,
  onOpenChange,
  onSuccess,
}: CreateTemplateSheetProps) {
  const { toast } = useToast();
  const [channel, setChannel] = React.useState<"whatsapp" | "email">(
    "whatsapp"
  );
  const [key, setKey] = React.useState("");
  const [name, setName] = React.useState("");
  const [language, setLanguage] = React.useState<"en" | "ar">("en");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload =
        channel === "whatsapp"
          ? { channel, key, name, language, bodyText: body }
          : { channel, key, name, subject, bodyHtml: body };

      const res = await fetch("/api/communications/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to create template.");
        return;
      }

      toast({
        tone: "success",
        title: "Template Saved",
        description: `${name} added to templates.`,
      });
      setKey("");
      setName("");
      setSubject("");
      setBody("");
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while saving template.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <FileText className="size-4" />
            </span>
            <div>
              <SheetTitle>Create Message Template</SheetTitle>
              <SheetDescription>
                Use {"{{name}}"} to personalize customer greetings.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <ErrorMessage message={error} />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-ch">Channel</Label>
                <Select
                  id="tpl-ch"
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as "whatsapp" | "email")
                  }
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                </Select>
              </div>
              {channel === "whatsapp" && (
                <div className="space-y-1.5">
                  <Label htmlFor="tpl-lang">Language</Label>
                  <Select
                    id="tpl-lang"
                    value={language}
                    onChange={(e) =>
                      setLanguage(e.target.value as "en" | "ar")
                    }
                  >
                    <option value="en">English (en)</option>
                    <option value="ar">Arabic (ar)</option>
                  </Select>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-name">Template Name *</Label>
              <Input
                id="tpl-name"
                required
                placeholder="Order Ready for Dispatch"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-key">Template Key *</Label>
              <Input
                id="tpl-key"
                required
                placeholder="order_ready_dispatch"
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
            </div>

            {channel === "email" && (
              <div className="space-y-1.5">
                <Label htmlFor="tpl-subj">Email Subject *</Label>
                <Input
                  id="tpl-subj"
                  required
                  placeholder="Your Contessa Collection Abaya is Ready"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="tpl-body">Template Body *</Label>
              <textarea
                id="tpl-body"
                required
                rows={4}
                placeholder="Hello {{name}}, your Contessa Collection order is now ready for dispatch."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm"
              />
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
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Template"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
