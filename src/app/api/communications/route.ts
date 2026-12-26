import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { sendMessageSchema } from "@/lib/validation/communications";
import {
  listCommunicationsData,
  sendCustomerMessage,
} from "@/lib/services/communications.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;

  try {
    const data = await listCommunicationsData(search);
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/communications error:", err);
    return NextResponse.json(
      { error: "Unable to load communications." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message payload." },
        { status: 400 }
      );
    }

    const result = await sendCustomerMessage(parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: `communication.${parsed.data.channel}_queued`,
      entity:
        parsed.data.channel === "whatsapp" ? "WhatsAppMessage" : "EmailLog",
      entityId: result.record.id,
    });

    return NextResponse.json(
      { ok: true, waMeUrl: result.waMeUrl },
      { status: 201 }
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Unable to queue message.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
