import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { createPaymobIntention } from "@/lib/integrations/paymob";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      orderId?: string;
      amountCents?: number;
    };
    const orderId = body.orderId?.trim();
    if (!orderId) {
      return NextResponse.json(
        { error: "Order reference is missing." },
        { status: 400 }
      );
    }

    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
        payments: {
          where: { status: "PAID" },
          select: { amount: true },
        },
      },
    });

    if (!order || order.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Order is unavailable for payment." },
        { status: 404 }
      );
    }

    const paid = order.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const balanceDue = Number(
      Math.max(0, Number(order.totalAmount) - paid).toFixed(2)
    );
    if (balanceDue <= 0) {
      return NextResponse.json(
        { error: "This order is already paid in full." },
        { status: 400 }
      );
    }

    const requestedAed =
      typeof body.amountCents === "number" && body.amountCents > 0
        ? Number((body.amountCents / 100).toFixed(2))
        : balanceDue;
    const targetAed =
      requestedAed > 0 && requestedAed <= balanceDue ? requestedAed : balanceDue;

    const env = getEnv();
    const origin = (
      env.APP_URL && !env.APP_URL.includes("localhost")
        ? env.APP_URL
        : request.nextUrl.origin
    ).replace(/\/+$/, "");

    const result = await createPaymobIntention({
      orderNumber: order.orderNumber,
      amountAed: targetAed,
      customer: {
        fullName: order.customer.fullName,
        phone: order.customer.phone,
        email: order.customer.email,
        city: order.customer.city,
      },
      items: [
        {
          name: `Order ${order.orderNumber}`,
          amountAed: targetAed,
          quantity: 1,
        },
      ],
      notificationUrl: `${origin}/api/webhooks/paymob`,
      redirectionUrl: `${origin}/payment/result?orderId=${order.id}`,
    });

    if (!result.ok || !result.checkoutUrl) {
      return NextResponse.json(
        { error: result.error ?? "Unable to restart payment." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, checkoutUrl: result.checkoutUrl });
  } catch {
    return NextResponse.json(
      { error: "Unable to process payment retry." },
      { status: 500 }
    );
  }
}
