import { after, NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { createPaymobIntention } from "@/lib/integrations/paymob";
import { orderCreateSchema } from "@/lib/validation/order";
import { createOrder, listOrders } from "@/lib/services/order.service";
import { recordAuditLog } from "@/lib/services/audit.service";
import { dispatchOrderCreatedNotifications } from "@/lib/services/communications.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const source = searchParams.get("source") ?? undefined;
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;

  try {
    const data = await listOrders({ search, status, source, page, pageSize });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json(
      { error: "Unable to load orders." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = orderCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order data." },
        { status: 400 }
      );
    }

    const created = await createOrder(parsed.data);

    let paymobCheckoutUrl: string | null = null;
    let paymobError: string | null = null;

    const shouldCreatePaymobLink =
      parsed.data.paymentOption === "PAYMENT_LINK" ||
      (parsed.data.paymentOption === "COD" &&
        parsed.data.generatePaymentLinkForCod);

    if (shouldCreatePaymobLink) {
      const env = getEnv();
      const origin = (
        env.APP_URL && !env.APP_URL.includes("localhost")
          ? env.APP_URL
          : request.nextUrl.origin
      ).replace(/\/+$/, "");

      const paymobRes = await createPaymobIntention({
        orderNumber: created.orderNumber,
        amountAed: Number(created.totalAmount),
        customer: {
          fullName: created.customer.fullName,
          phone: created.customer.phone,
          email: created.customer.email,
          city: created.customer.city,
        },
        items: created.items.map((it) => ({
          name: it.titleSnapshot,
          amountAed: Number(it.unitPrice),
          quantity: it.quantity,
        })),
        notificationUrl: `${origin}/api/webhooks/paymob`,
        redirectionUrl: `${origin}/payment/result?orderId=${created.id}`,
      });

      if (paymobRes.ok && paymobRes.checkoutUrl) {
        paymobCheckoutUrl = paymobRes.checkoutUrl;
        await recordAuditLog({
          adminId: session.sub !== "env-admin" ? session.sub : null,
          action: "order.paymob_link_created",
          entity: "Order",
          entityId: created.id,
          metadata: {
            orderNumber: created.orderNumber,
            amountAed: Number(created.totalAmount),
            intentionId: paymobRes.intentionId ?? null,
            checkoutUrl: paymobRes.checkoutUrl,
            authorName: session.name,
          },
        });
      } else {
        paymobError = paymobRes.error ?? "Unable to generate Paymob link.";
      }
    }

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "order.created",
      entity: "Order",
      entityId: created.id,
      metadata: {
        orderNumber: created.orderNumber,
        totalAmount: Number(created.totalAmount),
        status: created.status,
        paymentOption: parsed.data.paymentOption,
        paymobLinkCreated: Boolean(paymobCheckoutUrl),
      },
    });

    if (created.status !== "DRAFT") {
      after(async () => {
        try {
          await dispatchOrderCreatedNotifications(created);
        } catch {
          // Non-blocking: order creation succeeds even if notification provider fails
        }
      });
    }

    return NextResponse.json(
      {
        ok: true,
        order: created,
        paymobCheckoutUrl,
        paymobError,
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to create order.";
    console.error("POST /api/orders error:", err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
