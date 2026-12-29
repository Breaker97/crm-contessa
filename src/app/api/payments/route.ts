import { after, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { paymentCreateSchema } from "@/lib/validation/payment";
import { listPayments, recordPayment } from "@/lib/services/payment.service";
import { dispatchPaymentReceivedNotifications } from "@/lib/services/communications.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const method = searchParams.get("method") ?? undefined;
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;

  try {
    const data = await listPayments({
      search,
      status,
      method,
      page,
      pageSize,
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/payments error:", err);
    return NextResponse.json(
      { error: "Unable to load payments." },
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
    const parsed = paymentCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment data." },
        { status: 400 }
      );
    }

    const payment = await recordPayment(parsed.data);

    if (payment.status === "PAID") {
      after(async () => {
        try {
          await dispatchPaymentReceivedNotifications({
            orderId: payment.orderId,
            amount: Number(payment.amount),
            method: payment.method,
            reference: payment.reference,
          });
        } catch (notifyErr) {
          console.error("Order paid notification error:", notifyErr);
        }
      });
    }

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "payment.recorded",
      entity: "Payment",
      entityId: payment.id,
      metadata: {
        orderId: payment.orderId,
        amount: Number(payment.amount),
        method: payment.method,
      },
    });

    return NextResponse.json({ ok: true, payment }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Unable to record payment.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
