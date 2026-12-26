import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { refundCreateSchema } from "@/lib/validation/payment";
import { issueRefund } from "@/lib/services/payment.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = refundCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid refund data." },
        { status: 400 }
      );
    }

    const refund = await issueRefund(parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "payment.refund_issued",
      entity: "Refund",
      entityId: refund.id,
      metadata: {
        orderId: refund.orderId,
        amount: Number(refund.amount),
        reason: refund.reason,
      },
    });

    return NextResponse.json({ ok: true, refund }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Unable to issue refund.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
