"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileText, Mail, MessageSquare, Plus, Search, Send, UploadCloud } from "lucide-react";
import { formatDubaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/crm/page-header";
import { StatCard } from "@/components/crm/stat-card";
import { EmptyState } from "@/components/crm/empty-state";
import { StatusBadge } from "@/components/crm/status-badge";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { ComposeMessageSheet } from "@/components/communications/compose-message-sheet";
import { CreateTemplateSheet } from "@/components/communications/create-template-sheet";

interface WhatsAppMsgRow {
  id: string;
  customerId: string | null;
  customerName: string;
  toPhone: string;
  bodyText: string;
  status: string;
  createdAt: string;
}

interface EmailLogRow {
  id: string;
  customerId: string | null;
  customerName: string;
  toEmail: string;
  subject: string;
  status: string;
  createdAt: string;
}

interface CommunicationsWorkspaceProps {
  initialData: {
    whatsAppMessages: WhatsAppMsgRow[];
    emailLogs: EmailLogRow[];
    whatsAppTemplates: {
      id: string;
      key: string;
      name: string;
      language: string;
      bodyText: string;
    }[];
    emailTemplates: {
      id: string;
      key: string;
      name: string;
      subject: string;
      bodyHtml: string;
    }[];
    customers: {
      id: string;
      fullName: string;
      phone: string;
      whatsapp: string | null;
      email: string | null;
    }[];
    summary: {
      totalWhatsApp: number;
      totalEmails: number;
      totalTemplates: number;
    };
  };
}

export function CommunicationsWorkspace({
  initialData,
}: CommunicationsWorkspaceProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [data, setData] = React.useState(initialData);
  const [tab, setTab] = React.useState<"whatsapp" | "email" | "templates">(
    "whatsapp"
  );
  const [search, setSearch] = React.useState("");
  const [composeOpen, setComposeOpen] = React.useState(false);
  const [composePreset, setComposePreset] = React.useState<{
    channel: "whatsapp" | "email";
    templateId: string;
  } | null>(null);
  const [templateOpen, setTemplateOpen] = React.useState(false);

  function openComposeWithTemplate(
    channel: "whatsapp" | "email",
    templateId: string
  ) {
    setComposePreset({ channel, templateId });
    setComposeOpen(true);
  }
  const [submittingMetaId, setSubmittingMetaId] = React.useState<string | null>(
    null
  );

  async function handleSubmitToMeta(templateId: string, name: string) {
    setSubmittingMetaId(templateId);
    try {
      const res = await fetch("/api/communications/templates/submit-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Meta Submission Failed",
          description: json.error ?? "Unable to submit template to Meta.",
        });
        return;
      }
      toast({
        tone: "success",
        title: "Submitted to Meta",
        description: `"${name}" submitted (${json.status ?? "PENDING"}).`,
      });
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Unable to reach Meta submission endpoint.",
      });
    } finally {
      setSubmittingMetaId(null);
    }
  }

  const refreshData = React.useCallback(async (q: string) => {
    const res = await fetch(
      `/api/communications?search=${encodeURIComponent(q.trim())}`
    );
    const json = await res.json();
    if (res.ok) {
      setData(json);
    }
  }, []);

  const didMountRef = React.useRef(false);
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      refreshData(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, refreshData]);

  const waColumns: ColumnDef<WhatsAppMsgRow>[] = [
    {
      key: "customer",
      header: "Customer",
      cell: (m) => (
        <div>
          <p className="font-medium text-foreground">{m.customerName}</p>
          <p className="font-mono text-xs text-muted-foreground">{m.toPhone}</p>
        </div>
      ),
    },
    {
      key: "body",
      header: "Message",
      cell: (m) => (
        <span className="text-xs text-muted-foreground line-clamp-2 max-w-md">
          {m.bodyText}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (m) => (
        <StatusBadge
          status={m.status === "SENT" ? "active" : "pending"}
          label={m.status}
        />
      ),
    },
    {
      key: "date",
      header: "Date",
      className: "text-right",
      cell: (m) => (
        <span className="text-xs text-muted-foreground">
          {formatDubaiDate(m.createdAt)}
        </span>
      ),
    },
  ];

  const emailColumns: ColumnDef<EmailLogRow>[] = [
    {
      key: "customer",
      header: "Recipient",
      cell: (e) => (
        <div>
          <p className="font-medium text-foreground">{e.customerName}</p>
          <p className="text-xs text-muted-foreground">{e.toEmail}</p>
        </div>
      ),
    },
    {
      key: "subject",
      header: "Subject",
      cell: (e) => <span className="text-sm">{e.subject}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (e) => (
        <StatusBadge
          status={e.status === "SENT" ? "active" : "pending"}
          label={e.status}
        />
      ),
    },
    {
      key: "date",
      header: "Date",
      className: "text-right",
      cell: (e) => (
        <span className="text-xs text-muted-foreground">
          {formatDubaiDate(e.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Communications"
        description="WhatsApp & Email templates, customer messaging, and BullMQ notification logs."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTemplateOpen(true)}
            >
              <Plus className="size-4" />
              <span>New Template</span>
            </Button>
            <Button
              type="button"
              onClick={() => {
                setComposePreset(null);
                setComposeOpen(true);
              }}
            >
              <Send className="size-4" />
              <span>Compose Message</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          title="WhatsApp Logs"
          value={String(data.summary.totalWhatsApp)}
          icon={MessageSquare}
          accent
        />
        <StatCard
          title="Email Logs"
          value={String(data.summary.totalEmails)}
          icon={Mail}
        />
        <StatCard
          title="Saved Templates"
          value={String(data.summary.totalTemplates)}
          icon={FileText}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {(
            [
              {
                key: "whatsapp",
                label: `WhatsApp (${data.whatsAppMessages.length})`,
              },
              { key: "email", label: `Email (${data.emailLogs.length})` },
              {
                key: "templates",
                label: `Templates (${data.summary.totalTemplates})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                tab === t.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, phone, email..."
            className="pl-9"
          />
        </div>
      </div>

      {tab === "whatsapp" && (
        <ResponsiveDataView
          data={data.whatsAppMessages}
          keyExtractor={(m) => m.id}
          columns={waColumns}
          emptyState={
            <EmptyState
              icon={MessageSquare}
              title="No WhatsApp Messages Logged"
              description="Send your first customer WhatsApp update using Compose Message."
              action={
                <Button type="button" onClick={() => setComposeOpen(true)}>
                  <Send className="size-4" />
                  <span>Compose Message</span>
                </Button>
              }
            />
          }
          renderMobileCard={(m) => (
            <Card>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold">{m.customerName}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {m.toPhone}
                    </p>
                  </div>
                  <StatusBadge
                    status={m.status === "SENT" ? "active" : "pending"}
                    label={m.status}
                  />
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {m.bodyText}
                </p>
              </CardContent>
            </Card>
          )}
        />
      )}

      {tab === "email" && (
        <ResponsiveDataView
          data={data.emailLogs}
          keyExtractor={(e) => e.id}
          columns={emailColumns}
          emptyState={
            <EmptyState
              icon={Mail}
              title="No Emails Logged"
              description="Queue order confirmation or tailoring update emails to customers."
            />
          }
          renderMobileCard={(e) => (
            <Card>
              <CardContent className="p-4 space-y-1.5">
                <div className="flex items-start justify-between">
                  <p className="text-sm font-semibold">{e.customerName}</p>
                  <StatusBadge
                    status={e.status === "SENT" ? "active" : "pending"}
                    label={e.status}
                  />
                </div>
                <p className="text-xs text-muted-foreground">{e.toEmail}</p>
                <p className="text-xs font-medium">{e.subject}</p>
              </CardContent>
            </Card>
          )}
        />
      )}

      {tab === "templates" && (
        <div className="grid gap-3 md:grid-cols-2">
          {data.whatsAppTemplates.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {t.key}
                    </p>
                  </div>
                  <Badge variant="gold">WhatsApp · {t.language}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{t.bodyText}</p>
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openComposeWithTemplate("whatsapp", t.id)}
                  >
                    <Send className="size-3.5" />
                    <span>Use &amp; Send</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={submittingMetaId === t.id}
                    onClick={() => handleSubmitToMeta(t.id, t.name)}
                  >
                    <UploadCloud className="size-3.5" />
                    <span>
                      {submittingMetaId === t.id
                        ? "Submitting..."
                        : "Submit to Meta"}
                    </span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {data.emailTemplates.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {t.key}
                    </p>
                  </div>
                  <Badge variant="secondary">Email</Badge>
                </div>
                <p className="text-xs font-medium">{t.subject}</p>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {t.bodyHtml}
                </p>
                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openComposeWithTemplate("email", t.id)}
                  >
                    <Send className="size-3.5" />
                    <span>Use &amp; Send</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {data.summary.totalTemplates === 0 && (
            <div className="md:col-span-2">
              <EmptyState
                icon={FileText}
                title="No Templates Created Yet"
                description="Create reusable WhatsApp or Email templates for order confirmations and dispatch alerts."
                action={
                  <Button type="button" onClick={() => setTemplateOpen(true)}>
                    <Plus className="size-4" />
                    <span>New Template</span>
                  </Button>
                }
              />
            </div>
          )}
        </div>
      )}

      <ComposeMessageSheet
        key={
          composePreset
            ? `${composePreset.channel}-${composePreset.templateId}`
            : "custom"
        }
        open={composeOpen}
        onOpenChange={(next) => {
          setComposeOpen(next);
          if (!next) setComposePreset(null);
        }}
        customers={data.customers}
        whatsAppTemplates={data.whatsAppTemplates}
        emailTemplates={data.emailTemplates}
        initialChannel={composePreset?.channel}
        initialTemplateId={composePreset?.templateId}
        onSuccess={() => {
          refreshData(search);
          router.refresh();
        }}
      />

      <CreateTemplateSheet
        open={templateOpen}
        onOpenChange={setTemplateOpen}
        onSuccess={() => {
          refreshData(search);
          router.refresh();
        }}
      />
    </div>
  );
}
