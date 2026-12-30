"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Mail, MessageSquare, Search, Send } from "lucide-react";
import { formatDubaiDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/crm/page-header";
import { StatCard } from "@/components/crm/stat-card";
import { EmptyState } from "@/components/crm/empty-state";
import { StatusBadge, type StatusTone } from "@/components/crm/status-badge";
import {
  ResponsiveDataView,
  type ColumnDef,
} from "@/components/crm/responsive-data-view";
import { ComposeMessageSheet } from "@/components/communications/compose-message-sheet";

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
  const [data, setData] = React.useState(initialData);
  const [tab, setTab] = React.useState<"whatsapp" | "email">("whatsapp");
  const [search, setSearch] = React.useState("");
  const [composeOpen, setComposeOpen] = React.useState(false);

  const refresh = React.useCallback(async (q: string) => {
    const params = q ? `?search=${encodeURIComponent(q)}` : "";
    const res = await fetch(`/api/communications${params}`);
    const json = await res.json();
    if (res.ok && json.ok) {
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
      refresh(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, refresh]);

  const mapMsgStatus = (s: string): StatusTone => {
    if (s === "SENT" || s === "DELIVERED" || s === "READ") return "delivered";
    if (s === "FAILED") return "cancelled";
    return "pending";
  };

  const waColumns: ColumnDef<WhatsAppMsgRow>[] = [
    {
      key: "customer",
      header: "Customer",
      cell: (m) => (
        <div>
          <p className="text-sm font-semibold">{m.customerName}</p>
          <p className="font-mono text-xs text-muted-foreground">{m.toPhone}</p>
        </div>
      ),
    },
    {
      key: "body",
      header: "Message",
      cell: (m) => (
        <p className="max-w-md text-xs text-muted-foreground line-clamp-2 whitespace-pre-line">
          {m.bodyText}
        </p>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (m) => <StatusBadge status={mapMsgStatus(m.status)} label={m.status} />,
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
          <p className="text-sm font-semibold">{e.customerName}</p>
          <p className="text-xs text-muted-foreground">{e.toEmail}</p>
        </div>
      ),
    },
    {
      key: "subject",
      header: "Subject",
      cell: (e) => <p className="text-sm">{e.subject}</p>,
    },
    {
      key: "status",
      header: "Status",
      cell: (e) => <StatusBadge status={mapMsgStatus(e.status)} label={e.status} />,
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
    <div className="space-y-6">
      <PageHeader
        title="Communications"
        description="WhatsApp and Email notification history managed automatically via Meta API & Resend."
        actions={
          <Button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="h-10 w-full justify-center bg-[#543825] text-xs text-white hover:bg-[#6E4F3A] sm:w-auto sm:text-sm"
          >
            <Send className="size-4 shrink-0" />
            <span>Send Message</span>
          </Button>
        }
      />

      {/* 2 KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:gap-4">
        <StatCard
          title="WhatsApp Messages"
          value={String(data.summary.totalWhatsApp)}
          icon={MessageSquare}
          accent
        />
        <StatCard
          title="Emails Sent"
          value={String(data.summary.totalEmails)}
          icon={Mail}
        />
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              {
                key: "whatsapp",
                label: `WhatsApp Log (${data.summary.totalWhatsApp})`,
              },
              {
                key: "email",
                label: `Email Log (${data.summary.totalEmails})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors ${
                tab === t.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, phone, email..."
            className="pl-9 rounded-xl h-10"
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
              title="No WhatsApp Messages Yet"
              description="Automatic order notifications sent via WhatsApp will appear here."
            />
          }
          renderMobileCard={(m) => (
            <Card>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{m.customerName}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {m.toPhone}
                    </p>
                  </div>
                  <StatusBadge
                    status={mapMsgStatus(m.status)}
                    label={m.status}
                  />
                </div>
                <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-3">
                  {m.bodyText}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatDubaiDate(m.createdAt)}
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
              title="No Emails Sent Yet"
              description="Automatic order emails sent via Resend will appear here."
            />
          }
          renderMobileCard={(e) => (
            <Card>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{e.customerName}</p>
                    <p className="text-xs text-muted-foreground">{e.toEmail}</p>
                  </div>
                  <StatusBadge
                    status={mapMsgStatus(e.status)}
                    label={e.status}
                  />
                </div>
                <p className="text-xs font-medium">{e.subject}</p>
                <p className="text-[11px] text-muted-foreground">
                  {formatDubaiDate(e.createdAt)}
                </p>
              </CardContent>
            </Card>
          )}
        />
      )}

      <ComposeMessageSheet
        open={composeOpen}
        onOpenChange={setComposeOpen}
        customers={data.customers}
        whatsAppTemplates={data.whatsAppTemplates}
        emailTemplates={data.emailTemplates}
        onSuccess={() => {
          refresh(search);
          router.refresh();
        }}
      />
    </div>
  );
}
