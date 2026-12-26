import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { verifyPaymobHmac } from "@/lib/integrations/paymob";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function POST(request: NextRequest) {
  const hmac = request.nextUrl.searchParams.get("hmac");

  let body: { obj?: Record<string, unknown> };
  try {
    body = (await request.json()) as { obj?: Record<string, unknown> };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const obj = body?.obj;
  if (!verifyPaymobHmac(obj, hmac)) {
    return NextResponse.json({ error: "Invalid HMAC signature" }, { status: 401 });
  }

  const txId = obj?.id ? String(obj.id) : "";
  if (!txId) {
    return NextResponse.json({ ok: true, ignored: "Missing transaction id" });
  }

  const success = obj?.success === true;
  const pending = obj?.pending === true;
  const voided = obj?.is_voided === true;
  const refunded = obj?.is_refunded === true;

  if (!success || pending || voided || refunded) {
    return NextResponse.json({ ok: true, ignored: "Non-settled transaction" });
  }

  const orderObj = (obj?.order ?? {}) as Record<string, unknown>;
  const claims = (obj?.payment_key_claims ?? {}) as Record<string, unknown>;
  const extra = (claims.extra ?? {}) as Record<string, unknown>;

  const merchantOrderNumber =
    (typeof orderObj.merchant_order_id === "string" &&
      orderObj.merchant_order_id) ||
    (typeof extra.merchant_order_id === "string" && extra.merchant_order_id) ||
    null;

  if (!merchantOrderNumber) {
    return NextResponse.json({ ok: true, ignored: "Missing order reference" });
  }

  const paymobRef = `paymob:${txId}`;
  const amountAed = Number(
    (Number(obj?.amount_cents ?? 0) / 100).toFixed(2)
  );
  if (amountAed <= 0) {
    return NextResponse.json({ ok: true, ignored: "Zero amount" });
  }

  const result = await db.$transaction(async (tx) => {
    // Idempotency check: skip if this Paymob transaction was already recorded
    const existingPayment = await tx.payment.findFirst({
      where: { reference: paymobRef },
      select: { id: true },
    });
    if (existingPayment) {
      return { duplicate: true as const };
    }

    const order = await tx.order.findUnique({
      where: { orderNumber: merchantOrderNumber },
      include: {
        payments: {
          where: { status: "PAID" },
          select: { amount: true },
        },
      },
    });

    if (!order) {
      return { notFound: true as const };
    }

    const payment = await tx.payment.create({
      data: {
        orderId: order.id,
        method: "PAYMENT_LINK",
        status: "PAID",
        amount: amountAed,
        currency: order.currency,
        reference: paymobRef,
        paidAt: new Date(),
        notes: "Paid online via Paymob Checkout",
      },
    });

    const totalPaid =
      order.payments.reduce((sum, p) => sum + Number(p.amount), 0) + amountAed;
    const orderTotal = Number(order.totalAmount);
    const nextPaymentStatus =
      totalPaid >= orderTotal ? "PAID" : "PARTIALLY_PAID";

    await tx.order.update({
      where: { id: order.id },
      data: { paymentStatus: nextPaymentStatus },
    });

    await tx.customer.update({
      where: { id: order.customerId },
      data: {
        outstandingBalance: { decrement: amountAed },
      },
    });

    return {
      duplicate: false as const,
      orderId: order.id,
      paymentId: payment.id,
    };
  });

  if (!result.duplicate && !("notFound" in result)) {
    await recordAuditLog({
      action: "payment.paymob_webhook_settled",
      entity: "Payment",
      entityId: result.paymentId,
      metadata: {
        orderId: result.orderId,
        orderNumber: merchantOrderNumber,
        amountAed,
        paymobRef,
      },
    });
  }

  return NextResponse.json({ ok: true, ...result });
}
