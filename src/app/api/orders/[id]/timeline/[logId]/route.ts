import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

const updateNoteSchema = z.object({
  note: z.string().trim().min(1, "Comment cannot be empty.").max(2000),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: orderId, logId } = await context.params;
  const existing = await db.auditLog.findUnique({ where: { id: logId } });
  if (
    !existing ||
    existing.entity !== "Order" ||
    existing.entityId !== orderId ||
    existing.action !== "order.timeline_note"
  ) {
    return NextResponse.json(
      { error: "Only manual timeline notes can be edited." },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const parsed = updateNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid comment." },
        { status: 400 }
      );
    }

    const prevMeta =
      existing.metadata &&
      typeof existing.metadata === "object" &&
      !Array.isArray(existing.metadata)
        ? (existing.metadata as Record<string, unknown>)
        : {};

    const nextNote = parsed.data.note.trim();
    const authorName =
      (typeof prevMeta.authorName === "string" && prevMeta.authorName) ||
      session.name;
    const fileName =
      typeof prevMeta.fileName === "string" ? prevMeta.fileName : undefined;

    await db.auditLog.update({
      where: { id: logId },
      data: {
        metadata: {
          ...prevMeta,
          note: nextNote,
          editedAt: new Date().toISOString(),
          editedBy: session.name,
        } as Prisma.InputJsonValue,
      },
    });

    const byUser = authorName ? ` · by ${authorName}` : "";
    return NextResponse.json({
      ok: true,
      logId,
      rawNote: nextNote,
      title: `${nextNote}${byUser} (edited)`,
      detail: fileName ? `Attachment: ${fileName}` : undefined,
    });
  } catch (err) {
    console.error("PATCH /api/orders/[id]/timeline/[logId] error:", err);
    return NextResponse.json(
      { error: "Unable to update timeline note." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: orderId, logId } = await context.params;
  const existing = await db.auditLog.findUnique({ where: { id: logId } });
  if (
    !existing ||
    existing.entity !== "Order" ||
    existing.entityId !== orderId ||
    existing.action !== "order.timeline_note"
  ) {
    return NextResponse.json(
      { error: "Only manual timeline notes or attachments can be deleted." },
      { status: 404 }
    );
  }

  try {
    await db.auditLog.delete({ where: { id: logId } });
    return NextResponse.json({ ok: true, deletedId: logId });
  } catch (err) {
    console.error("DELETE /api/orders/[id]/timeline/[logId] error:", err);
    return NextResponse.json(
      { error: "Unable to delete timeline note." },
      { status: 500 }
    );
  }
}
