import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { createPresignedDownloadUrl, isR2Configured } from "@/lib/storage/r2";

const timelineNoteSchema = z.object({
  note: z.string().trim().max(2000).optional().default(""),
  r2Key: z.string().trim().optional().nullable(),
  fileName: z.string().trim().max(255).optional().nullable(),
  mimeType: z.string().trim().max(100).optional().nullable(),
});

function isSyntheticAdminId(id?: string | null): boolean {
  if (!id) return true;
  return id === "env-admin" || id.startsWith("admin_");
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: orderId } = await context.params;
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { id: true },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = timelineNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid timeline entry." },
        { status: 400 }
      );
    }

    const note = parsed.data.note.trim();
    const r2Key = parsed.data.r2Key?.trim() || null;

    if (!note && !r2Key) {
      return NextResponse.json(
        { error: "Enter a note or attach a file." },
        { status: 400 }
      );
    }

    if (r2Key && !r2Key.startsWith(`orders/${orderId}/timeline/`)) {
      return NextResponse.json(
        { error: "Invalid attachment key for this order." },
        { status: 400 }
      );
    }

    const safeAdminId = isSyntheticAdminId(session.sub) ? null : session.sub;
    const fileName = parsed.data.fileName || null;
    const mimeType = parsed.data.mimeType || null;

    const created = await db.auditLog.create({
      data: {
        adminId: safeAdminId,
        action: "order.timeline_note",
        entity: "Order",
        entityId: orderId,
        metadata: {
          note,
          r2Key,
          fileName,
          mimeType,
          authorId: session.sub,
          author: session.email,
          authorEmail: session.email,
          authorName: session.name,
        },
      },
    });

    let attachmentUrl: string | undefined;
    if (r2Key && isR2Configured()) {
      try {
        attachmentUrl = await createPresignedDownloadUrl({
          key: r2Key,
          expiresInSeconds: 300,
        });
      } catch {
        attachmentUrl = undefined;
      }
    }

    const byUser = session.name ? ` · by ${session.name}` : "";
    const entry = {
      id: `aud-${created.id}`,
      logId: created.id,
      rawNote: note,
      editable: true,
      title: `${note || `Attachment added: ${fileName ?? "File"}`}${byUser}`,
      detail: note && fileName ? `Attachment: ${fileName}` : undefined,
      attachmentUrl,
      attachmentName: fileName ?? undefined,
      attachmentMime: mimeType ?? undefined,
      tone: "default" as const,
      at: created.createdAt.toISOString(),
    };

    return NextResponse.json({ ok: true, entry }, { status: 201 });
  } catch (err) {
    console.error("POST /api/orders/[id]/timeline error:", err);
    return NextResponse.json(
      { error: "Unable to post timeline entry." },
      { status: 500 }
    );
  }
}
