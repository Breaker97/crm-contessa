"use client";

import * as React from "react";
import Link from "next/link";
import { RefreshCw, Search, ShieldCheck, User } from "lucide-react";
import { formatDubaiDate } from "@/lib/utils";
import type { AdminLogEntry } from "@/lib/services/audit.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/crm/page-header";
import { EmptyState } from "@/components/crm/empty-state";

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
  const [logs, setLogs] = React.useState<AdminLogEntry[]>(initialLogs);
  const [search, setSearch] = React.useState("");
  const [author, setAuthor] = React.useState("all");
  const [loading, setLoading] = React.useState(false);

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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchLogs(search, author)}
            disabled={loading}
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        }
      />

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

                    <div className="text-right text-xs text-muted-foreground font-mono">
                      <span>{formatDubaiDate(log.createdAt)}</span>
                      {" · "}
                      <span>{formatDubaiTime(log.createdAt)}</span>
                      {log.ipAddress && (
                        <span className="ml-2 text-[11px] opacity-75">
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
