"use client";

import * as React from "react";
import { ExternalLink, MessageSquare, Send } from "lucide-react";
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

interface CustomerOption {
  id: string;
  fullName: string;
  phone: string;
  whatsapp: string | null;
  email: string | null;
}

interface WhatsAppTemplateOption {
  id: string;
  name: string;
  bodyText: string;
}

interface EmailTemplateOption {
  id: string;
  name: string;
  subject: string;
  bodyHtml: string;
}

interface ComposeMessageSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: CustomerOption[];
  whatsAppTemplates: WhatsAppTemplateOption[];
  emailTemplates: EmailTemplateOption[];
  initialChannel?: "whatsapp" | "email";
  initialTemplateId?: string | null;
  onSuccess: () => void;
}

export function ComposeMessageSheet({
  open,
  onOpenChange,
  customers,
  whatsAppTemplates,
  emailTemplates,
  initialChannel,
  initialTemplateId,
  onSuccess,
}: ComposeMessageSheetProps) {
  const { toast } = useToast();
  const resolvedChannel = initialChannel ?? "whatsapp";
  const initialTpl = initialTemplateId
    ? resolvedChannel === "whatsapp"
      ? whatsAppTemplates.find((t) => t.id === initialTemplateId)
      : emailTemplates.find((t) => t.id === initialTemplateId)
    : undefined;

  const [channel, setChannel] = React.useState<"whatsapp" | "email">(
    resolvedChannel
  );
  const [customerId, setCustomerId] = React.useState("");
  const [templateId, setTemplateId] = React.useState(
    initialTemplateId ?? ""
  );
  const [subject, setSubject] = React.useState(
    initialTpl && "subject" in initialTpl
      ? initialTpl.subject.replace(/\{\{name\}\}/gi, "Valued Client")
      : ""
  );
  const [body, setBody] = React.useState(
    initialTpl
      ? ("bodyText" in initialTpl
          ? initialTpl.bodyText
          : initialTpl.bodyHtml
        ).replace(/\{\{name\}\}/gi, "Valued Client")
      : ""
  );
  const [waMeUrl, setWaMeUrl] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function handleSelectTemplate(id: string, targetCustomerId = customerId) {
    setTemplateId(id);
    const cust = customers.find((c) => c.id === targetCustomerId);
    const firstName = cust?.fullName.split(" ")[0] ?? "Valued Client";

    if (channel === "whatsapp") {
      const tpl = whatsAppTemplates.find((t) => t.id === id);
      if (tpl) {
        setBody(tpl.bodyText.replace(/\{\{name\}\}/gi, firstName));
      }
    } else {
      const tpl = emailTemplates.find((t) => t.id === id);
      if (tpl) {
        setSubject(tpl.subject.replace(/\{\{name\}\}/gi, firstName));
        setBody(tpl.bodyHtml.replace(/\{\{name\}\}/gi, firstName));
      }
    }
  }

  function handleSelectCustomer(nextCustomerId: string) {
    setCustomerId(nextCustomerId);
    if (templateId) {
      handleSelectTemplate(templateId, nextCustomerId);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setWaMeUrl(null);
    setSending(true);

    try {
      const res = await fetch("/api/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          customerId,
          templateId: templateId || null,
          subject,
          body,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to send message.");
        return;
      }

      toast({
        tone: "success",
        title:
          channel === "whatsapp" ? "WhatsApp Logged & Queued" : "Email Queued",
        description: "Recorded in communication logs and BullMQ queue.",
      });

      if (data.waMeUrl) {
        setWaMeUrl(data.waMeUrl);
      } else {
        setBody("");
        setSubject("");
        onOpenChange(false);
      }
      onSuccess();
    } catch {
      setError("Network error while sending message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <MessageSquare className="size-4" />
            </span>
            <div>
              <SheetTitle>Compose Customer Message</SheetTitle>
              <SheetDescription>
                Send or queue a WhatsApp or Email update.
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

            {waMeUrl && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-2 text-xs text-emerald-900">
                <p className="font-semibold">
                  Message logged! Open in WhatsApp to send immediately:
                </p>
                <a
                  href={waMeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 underline"
                >
                  <span>Open WhatsApp Chat</span>
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="msg-ch">Channel</Label>
                <Select
                  id="msg-ch"
                  value={channel}
                  onChange={(e) => {
                    setChannel(e.target.value as "whatsapp" | "email");
                    setTemplateId("");
                  }}
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="msg-tpl">Template</Label>
                <Select
                  id="msg-tpl"
                  value={templateId}
                  onChange={(e) => handleSelectTemplate(e.target.value)}
                >
                  <option value="">Custom message</option>
                  {(channel === "whatsapp"
                    ? whatsAppTemplates
                    : emailTemplates
                  ).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="msg-cust">Customer *</Label>
              <Select
                id="msg-cust"
                required
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} · {channel === "whatsapp" ? c.phone : c.email ?? "No email"}
                  </option>
                ))}
              </Select>
            </div>

            {channel === "email" && (
              <div className="space-y-1.5">
                <Label htmlFor="msg-subj">Subject *</Label>
                <Input
                  id="msg-subj"
                  required
                  placeholder="Your Contessa Collection Order Update"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="msg-body">Message *</Label>
              <textarea
                id="msg-body"
                required
                rows={5}
                placeholder="Write your message here..."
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
              Close
            </Button>
            <Button type="submit" disabled={sending}>
              <Send className="size-4" />
              <span>{sending ? "Sending..." : "Queue & Log"}</span>
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
