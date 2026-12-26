import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export async function recordAuditLog(params: {
  adminId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string;
}): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        adminId: params.adminId ?? null,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        metadata: params.metadata,
        ipAddress: params.ipAddress,
      },
    });
  } catch (err) {
    console.warn("[AuditLog] Failed to record:", err);
  }
}
