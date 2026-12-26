import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  exchangeStatusEnum,
  returnStatusEnum,
  updateReturnOrExchangeSchema,
} from "@/lib/validation/returns";
import {
  updateExchangeStatus,
  updateReturnStatus,
} from "@/lib/services/returns.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updateReturnOrExchangeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload." },
        { status: 400 }
      );
    }

    if (parsed.data.type === "exchange") {
      const st = exchangeStatusEnum.safeParse(parsed.data.status);
      if (!st.success) {
        return NextResponse.json(
          { error: "Invalid exchange status." },
          { status: 400 }
        );
      }
      const updated = await updateExchangeStatus(id, st.data);
      await recordAuditLog({
        adminId: session.sub !== "env-admin" ? session.sub : null,
        action: "exchange.status_updated",
        entity: "Exchange",
        entityId: updated.id,
        metadata: { status: updated.status },
      });
      return NextResponse.json({ ok: true, exchange: updated });
    }

    const st = returnStatusEnum.safeParse(parsed.data.status);
    if (!st.success) {
      return NextResponse.json(
        { error: "Invalid return status." },
        { status: 400 }
      );
    }
    const updated = await updateReturnStatus(id, st.data);
    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "return.status_updated",
      entity: "ReturnRequest",
      entityId: updated.id,
      metadata: { status: updated.status },
    });
    return NextResponse.json({ ok: true, returnRequest: updated });
  } catch {
    return NextResponse.json(
      { error: "Unable to update status." },
      { status: 400 }
    );
  }
}
