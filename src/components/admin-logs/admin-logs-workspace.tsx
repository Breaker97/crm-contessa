"use client";

import * as React from "react";
import Link from "next/link";
import { RefreshCw, Search, ShieldCheck, Trash2, User } from "lucide-react";
import { formatDubaiDate } from "@/lib/utils";
import type { AdminLogEntry } from "@/lib/services/audit.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/crm/page-header";
import { EmptyState } from "@/components/crm/empty-state";

type ClearScope = "older_24h" | "last_24h" | "older_7d" | "older_30d" | "all";

const CLEAR_OPTIONS: {
  value: ClearScope;
  label: string;
  description: string;
}[] = [
  {
    value: "older_24h",
    label: "Older than 24 hours",
    description: "Keep the last 24 hours and delete everything older.",
  },
  {
    value: "last_24h",
    label: "Last 24 hours",
    description: "Delete only logs recorded within the past 24 hours.",
  },
  {
    value: "older_7d",
    label: "Older than 7 days",
    description: "Keep the last 7 days and delete older history.",
  },
  {
    value: "older_30d",
    label: "Older than 30 days",
    description: "Keep the last 30 days and delete older history.",
  },
  {
    value: "all",
    label: "Clear ALL logs",
    description: "Permanently delete every admin activity log entry.",
  },
];

function formatDubaiTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function getEntityHref(entity: string | null, entityId: string | null): string | null {
  if (!entity || !entityId) return null;
  switch (entity) {
    case "Order":
      return `/orders/${entityId}`;
    case "Customer":
      return `/customers/${entityId}`;
    case "Employee":
      return `/employees/${entityId}`;
    case "Product":
      return `/products/${entityId}`;
    default:
      return null;
  }
}

function formatMetaValue(val: unknown): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val);
  }
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export function AdminLogsWorkspace({
  initialLogs,
}: {
  initialLogs: AdminLogEntry[];
}) {
  const { toast } = useToast();
  const [logs, setLogs] = React.useState<AdminLogEntry[]>(initialLogs);
  const [search, setSearch] = React.useState("");
  const [author, setAuthor] = React.useState("all");
  const [loading, setLoading] = React.useState(false);
  const [clearOpen, setClearOpen] = React.useState(false);
  const [clearScope, setClearScope] = React.useState<ClearScope>("older_24h");
  const [clearing, setClearing] = React.useState(false);

  const fetchLogs = React.useCallback(async (q: string, auth: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("search", q.trim());
      if (auth !== "all") params.set("author", auth);
      const res = await fetch(`/api/admin-logs?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.ok) {
        setLogs(data.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleClearLogs() {
    setClearing(true);
    try {
      const res = await fetch(`/api/admin-logs?scope=${encodeURIComponent(clearScope)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Clear Logs Failed",
          description: data.error ?? "Unable to clear admin logs.",
        });
        return;
      }
      const chosen = CLEAR_OPTIONS.find((o) => o.value === clearScope);
      toast({
        tone: "success",
        title: "Admin Logs Cleared",
        description: `Deleted ${data.deletedCount ?? 0} log entr${data.deletedCount === 1 ? "y" : "ies"} (${chosen?.label ?? clearScope}).`,
      });
      setClearOpen(false);
      await fetchLogs(search, author);
    } catch {
      toast({
        tone: "error",
        title: "Network Error",
        description: "Could not reach the server to clear logs.",
      });
    } finally {
      setClearing(false);
    }
  }

  React.useEffect(() => {
    const timer = setTimeout(() => {
      fetchLogs(search, author);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, author, fetchLogs]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Activity Logs"
        description="Private audit trail (visible only to Faizan) — tracks which admin logged in, what they created, and every change made."
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fetchLogs(search, author)}
              disabled={loading}
              className="h-9.5 w-full justify-center text-xs sm:h-9 sm:w-auto"
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setClearOpen(true)}
              className="h-9.5 w-full justify-center border-rose-200 bg-rose-50/70 text-xs text-rose-700 hover:bg-rose-100 hover:text-rose-800 sm:h-9 sm:w-auto"
            >
              <Trash2 className="size-3.5" />
              <span>Clear Logs</span>
            </Button>
          </div>
        }
      />

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent className="max-w-md p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Trash2 className="size-4 text-rose-600" />
              <span>Clear Admin Logs</span>
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              Choose which logs to permanently delete. Only Faizan can perform this action.
            </p>
          </DialogHeader>

          <div className="space-y-2 py-2">
            {CLEAR_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setClearScope(opt.value)}
                className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  clearScope === opt.value
                    ? opt.value === "all"
                      ? "border-rose-400 bg-rose-50/80"
                      : "border-[#543825] bg-[#FAF2EE]"
                    : "border-border bg-card hover:bg-secondary/40"
                }`}
              >
                <p
                  className={`text-sm font-semibold ${
                    opt.value === "all" ? "text-rose-700" : "text-foreground"
                  }`}
                >
                  {opt.label}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {opt.description}
                </p>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setClearOpen(false)}
              disabled={clearing}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleClearLogs}
              disabled={clearing}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              <Trash2 className="size-3.5" />
              <span>{clearing ? "Clearing..." : "Delete Selected Logs"}</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search action, order #, admin name, customer, or changed value..."
                className="pl-9 rounded-xl h-10"
              />
            </div>
            <Select
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              wrapperClassName="w-full sm:w-52"
              className="rounded-xl h-10"
            >
              <option value="all">All Admins</option>
              <option value="admin_1">Faizan (admin_1)</option>
              <option value="admin_2">Shahnaz (admin_2)</option>
              <option value="admin_3">Malik Asad (admin_3)</option>
              <option value="system">System / Webhook</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {logs.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No matching admin logs"
          description="Try clearing your search or selecting All Admins."
        />
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const href = getEntityHref(log.entity, log.entityId);
            const detailEntries = log.metadata
              ? Object.entries(log.metadata).filter(
                  ([k]) =>
                    !["authorId", "authorName", "authorEmail"].includes(k)
                )
              : [];

            return (
              <Card key={log.id} className="overflow-hidden">
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="gold" className="gap-1.5">
                        <User className="size-3" />
                        <span>{log.authorName}</span>
                        {log.authorId && (
                          <span className="opacity-75 font-mono text-[10px]">
                            ({log.authorId})
                          </span>
                        )}
                      </Badge>
                      <Badge variant="secondary" className="font-mono text-[11px]">
                        {log.action}
                      </Badge>
                      {log.entity && (
                        <span className="text-xs text-muted-foreground">
                          {log.entity}
                          {log.entityId ? (
                            href ? (
                              <>
                                {" · "}
                                <Link
                                  href={href}
                                  className="font-mono font-medium text-brand-gold-deep hover:underline"
                                >
                                  {log.entityId}
                                </Link>
                              </>
                            ) : (
                              <span className="font-mono"> · {log.entityId}</span>
                            )
                          ) : null}
                        </span>
                      )}
                    </div>

                    <div className="text-left sm:text-right text-[11px] sm:text-xs text-muted-foreground font-mono">
                      <span>{formatDubaiDate(log.createdAt)}</span>
                      {" · "}
                      <span>{formatDubaiTime(log.createdAt)}</span>
                      {log.ipAddress && (
                        <span className="ml-2 text-[10px] sm:text-[11px] opacity-75">
                          IP: {log.ipAddress}
                        </span>
                      )}
                    </div>
                  </div>

                  {detailEntries.length > 0 && (
                    <div className="rounded-xl border border-border bg-secondary/35 p-3">
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                        {detailEntries.map(([key, value]) => (
                          <div key={key} className="min-w-0">
                            <span className="font-medium text-muted-foreground">
                              {key}:{" "}
                            </span>
                            <span className="font-mono text-foreground break-all">
                              {formatMetaValue(value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
