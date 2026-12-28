import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { recordAuditLog } from "@/lib/services/audit.service";

const timelineNoteSchema = z.object({
  note: z.string().trim().max(2000).optional().default(""),
  r2Key: z.string().trim().optional().nullable(),
  fileName: z.string().trim().max(255).optional().nullable(),
  mimeType: z.string().trim().max(100).optional().nullable(),
});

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

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "order.timeline_note",
      entity: "Order",
      entityId: orderId,
      metadata: {
        note,
        r2Key,
        fileName: parsed.data.fileName || null,
        mimeType: parsed.data.mimeType || null,
        author: session.email,
        authorName: session.name,
      },
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("POST /api/orders/[id]/timeline error:", err);
    return NextResponse.json(
      { error: "Unable to post timeline entry." },
      { status: 500 }
    );
  }
}
