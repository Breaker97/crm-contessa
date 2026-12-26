import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  createExchangeSchema,
  createReturnSchema,
} from "@/lib/validation/returns";
import {
  createExchangeRequest,
  createReturnRequest,
  listReturnsWorkspaceData,
} from "@/lib/services/returns.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;

  try {
    const data = await listReturnsWorkspaceData(search);
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/returns error:", err);
    return NextResponse.json(
      { error: "Unable to load returns and exchanges." },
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

    if (body?.type === "exchange") {
      const parsed = createExchangeSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid exchange data." },
          { status: 400 }
        );
      }

      const exchange = await createExchangeRequest(parsed.data);
      await recordAuditLog({
        adminId: session.sub !== "env-admin" ? session.sub : null,
        action: "exchange.created",
        entity: "Exchange",
        entityId: exchange.id,
        metadata: { exchangeNumber: exchange.exchangeNumber },
      });

      return NextResponse.json({ ok: true, exchange }, { status: 201 });
    }

    const parsed = createReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid return data." },
        { status: 400 }
      );
    }

    const ret = await createReturnRequest(parsed.data);
    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "return.created",
      entity: "ReturnRequest",
      entityId: ret.id,
      metadata: { returnNumber: ret.returnNumber },
    });

    return NextResponse.json({ ok: true, returnRequest: ret }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to create return or exchange request." },
      { status: 400 }
    );
  }
}
