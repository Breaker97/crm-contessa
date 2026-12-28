import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { verifyPaymobHmac } from "@/lib/integrations/paymob";
import { recordAuditLog } from "@/lib/services/audit.service";
import { dispatchOrderCreatedNotifications } from "@/lib/services/communications.service";
import { scheduleUrgentOrderReminder } from "@/lib/services/urgent-reminder.service";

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

  const rawMerchantOrderNumber =
    (typeof orderObj.merchant_order_id === "string" &&
      orderObj.merchant_order_id) ||
    (typeof extra.merchant_order_id === "string" && extra.merchant_order_id) ||
    null;

  const merchantOrderNumber = rawMerchantOrderNumber
    ? rawMerchantOrderNumber.replace(/-\d{10,}$/, "")
    : null;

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
        customer: true,
        payments: {
          where: { status: "PAID" },
          select: { amount: true },
        },
      },
    });

    if (!order) {
      return { notFound: true as const };
    }

    const orderTotal = Number(order.totalAmount);
    const wasDraft = order.status === "DRAFT";

    // Server-side verification: Draft orders require full payment matching DB total
    if (wasDraft && amountAed + 0.01 < orderTotal) {
      return { amountMismatch: true as const, orderId: order.id };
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
    const nextPaymentStatus =
      totalPaid >= orderTotal - 0.01 ? "PAID" : "PARTIALLY_PAID";

    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: nextPaymentStatus,
        ...(wasDraft ? { status: "CONFIRMED" } : {}),
      },
    });

    if (wasDraft) {
      await tx.customer.update({
        where: { id: order.customerId },
        data: {
          totalOrders: { increment: 1 },
          totalSpent: { increment: orderTotal },
          ...(totalPaid < orderTotal - 0.01
            ? { outstandingBalance: { increment: orderTotal - totalPaid } }
            : {}),
          lastOrderDate: new Date(),
        },
      });
    } else {
      await tx.customer.update({
        where: { id: order.customerId },
        data: {
          outstandingBalance: { decrement: amountAed },
        },
      });
    }

    return {
      duplicate: false as const,
      wasDraft,
      orderId: order.id,
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount,
      expectedDeliveryDate: order.expectedDeliveryDate,
      customer: order.customer,
      paymentId: payment.id,
    };
  });

  if (!result.duplicate && !("notFound" in result) && !("amountMismatch" in result)) {
    if (result.wasDraft) {
      if (result.expectedDeliveryDate) {
        scheduleUrgentOrderReminder({
          orderId: result.orderId,
          orderNumber: result.orderNumber,
          expectedDeliveryDate: result.expectedDeliveryDate,
        }).catch(() => {});
      }
      try {
        await dispatchOrderCreatedNotifications({
          id: result.orderId,
          orderNumber: result.orderNumber,
          totalAmount: result.totalAmount,
          customer: result.customer,
        });
      } catch {
        // Non-blocking notification failure
      }
    }

    await recordAuditLog({
      action: "payment.paymob_webhook_settled",
      entity: "Payment",
      entityId: result.paymentId,
      metadata: {
        orderId: result.orderId,
        orderNumber: merchantOrderNumber,
        amountAed,
        paymobRef,
        promotedFromDraft: result.wasDraft,
      },
    });
  }

  return NextResponse.json({ ok: true, ...result });
}
