import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/auth/session";
import type { Prisma } from "@prisma/client";

function isSyntheticAdminId(id?: string | null): boolean {
  if (!id) return true;
  return (
    id === "env-admin" ||
    id.startsWith("admin_") ||
    id.startsWith("admin-")
  );
}

export async function recordAuditLog(params: {
  adminId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string;
}): Promise<void> {
  try {
    let session: Awaited<ReturnType<typeof getAdminSession>> = null;
    try {
      session = await getAdminSession();
    } catch {
      session = null;
    }

    const baseMeta =
      params.metadata &&
      typeof params.metadata === "object" &&
      !Array.isArray(params.metadata)
        ? (params.metadata as Record<string, unknown>)
        : {};

    const enrichedMeta: Record<string, unknown> = {
      ...baseMeta,
      ...(session
        ? {
            authorId: baseMeta.authorId ?? session.sub,
            authorName: baseMeta.authorName ?? session.name,
            authorEmail: baseMeta.authorEmail ?? session.email,
          }
        : {}),
    };

    const safeAdminId = !isSyntheticAdminId(params.adminId)
      ? params.adminId
      : session && !isSyntheticAdminId(session.sub)
        ? session.sub
        : null;

    await db.auditLog.create({
      data: {
        adminId: safeAdminId ?? null,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        metadata: enrichedMeta as Prisma.InputJsonValue,
        ipAddress: params.ipAddress,
      },
    });
  } catch (err) {
    console.warn("[AuditLog] Failed to record:", err);
  }
}

export interface AdminLogEntry {
  id: string;
  action: string;
  entity: string | null;
  entityId: string | null;
  authorId: string | null;
  authorName: string;
  authorEmail: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export async function listAuditLogs(params?: {
  search?: string;
  author?: string;
  limit?: number;
}): Promise<{ logs: AdminLogEntry[]; total: number }> {
  const take = Math.min(200, Math.max(20, params?.limit ?? 120));
  const rows = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: {
      admin: { select: { id: true, name: true, email: true } },
    },
  });

  const q = params?.search?.trim().toLowerCase() ?? "";
  const authorFilter = params?.author?.trim().toLowerCase() ?? "all";

  const mapped: AdminLogEntry[] = rows.map((r) => {
    const meta =
      r.metadata && typeof r.metadata === "object" && !Array.isArray(r.metadata)
        ? (r.metadata as Record<string, unknown>)
        : null;

    const authorId =
      (typeof meta?.authorId === "string" ? meta.authorId : null) ??
      r.adminId ??
      null;
    const authorName =
      (typeof meta?.authorName === "string" ? meta.authorName : null) ??
      r.admin?.name ??
      "System / Webhook";
    const authorEmail =
      (typeof meta?.authorEmail === "string" ? meta.authorEmail : null) ??
      r.admin?.email ??
      null;

    return {
      id: r.id,
      action: r.action,
      entity: r.entity ?? null,
      entityId: r.entityId ?? null,
      authorId,
      authorName,
      authorEmail,
      ipAddress: r.ipAddress ?? null,
      metadata: meta,
      createdAt: r.createdAt.toISOString(),
    };
  });

  const filtered = mapped.filter((entry) => {
    if (authorFilter !== "all") {
      const matchId = entry.authorId?.toLowerCase() === authorFilter;
      const matchName = entry.authorName.toLowerCase().includes(authorFilter);
      if (!matchId && !matchName) return false;
    }
    if (!q) return true;
    const haystack = [
      entry.action,
      entry.entity ?? "",
      entry.entityId ?? "",
      entry.authorName,
      entry.authorId ?? "",
      entry.authorEmail ?? "",
      entry.ipAddress ?? "",
      entry.metadata ? JSON.stringify(entry.metadata) : "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return {
    logs: filtered,
    total: filtered.length,
  };
}
