import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { createPaymobIntention } from "@/lib/integrations/paymob";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      customer: true,
      items: true,
      payments: {
        where: { status: "PAID" },
        select: { amount: true },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const totalPaid = order.payments.reduce(
    (sum, p) => sum + Number(p.amount),
    0
  );
  const balanceDue = Number(
    Math.max(0, Number(order.totalAmount) - totalPaid).toFixed(2)
  );

  if (balanceDue <= 0) {
    return NextResponse.json(
      { error: "This order is already fully paid." },
      { status: 400 }
    );
  }

  let body: { amountAed?: number; percent?: number } = {};
  try {
    const raw = await request.text();
    if (raw) {
      body = JSON.parse(raw) as typeof body;
    }
  } catch {
    body = {};
  }

  let linkAmount = balanceDue;
  if (typeof body.percent === "number" && Number.isFinite(body.percent)) {
    if (body.percent <= 0 || body.percent > 100) {
      return NextResponse.json(
        { error: "Percentage must be between 1% and 100%." },
        { status: 400 }
      );
    }
    linkAmount = Number(((balanceDue * body.percent) / 100).toFixed(2));
  } else if (
    typeof body.amountAed === "number" &&
    Number.isFinite(body.amountAed)
  ) {
    linkAmount = Number(body.amountAed.toFixed(2));
  }

  if (linkAmount <= 0) {
    return NextResponse.json(
      { error: "Payment link amount must be greater than 0 AED." },
      { status: 400 }
    );
  }
  if (linkAmount > balanceDue) {
    return NextResponse.json(
      {
        error: `Payment link amount cannot exceed pending balance (AED ${balanceDue.toFixed(2)}).`,
      },
      { status: 400 }
    );
  }

  const env = getEnv();
  const origin = (
    env.APP_URL && !env.APP_URL.includes("localhost")
      ? env.APP_URL
      : request.nextUrl.origin
  ).replace(/\/+$/, "");

  const result = await createPaymobIntention({
    orderNumber: order.orderNumber,
    amountAed: linkAmount,
    customer: {
      fullName: order.customer.fullName,
      phone: order.customer.phone,
      email: order.customer.email,
      city: order.customer.city,
    },
    items:
      linkAmount === Number(order.totalAmount) && order.items.length > 0
        ? order.items.map((it) => ({
            name: it.titleSnapshot,
            amountAed: Number(it.unitPrice),
            quantity: it.quantity,
          }))
        : [
            {
              name:
                linkAmount < balanceDue
                  ? `Advance Payment for Order ${order.orderNumber}`
                  : `Balance for Order ${order.orderNumber}`,
              amountAed: linkAmount,
              quantity: 1,
            },
          ],
    notificationUrl: `${origin}/api/webhooks/paymob`,
    redirectionUrl: `${origin}/payment/result?orderId=${order.id}`,
  });

  if (!result.ok || !result.checkoutUrl) {
    return NextResponse.json(
      { error: result.error ?? "Unable to create Paymob payment link." },
      { status: 400 }
    );
  }

  await recordAuditLog({
    adminId: session.sub !== "env-admin" ? session.sub : null,
    action: "order.paymob_link_created",
    entity: "Order",
    entityId: order.id,
    metadata: {
      orderNumber: order.orderNumber,
      amountAed: linkAmount,
      intentionId: result.intentionId ?? null,
      checkoutUrl: result.checkoutUrl,
      authorName: session.name,
    },
  });

  return NextResponse.json({
    ok: true,
    checkoutUrl: result.checkoutUrl,
    amountAed: linkAmount,
  });
}
