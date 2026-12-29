import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { db } from "@/lib/db";
import { createPaymobIntention } from "@/lib/integrations/paymob";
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

export async function POST(request: NextRequest) {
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

      const result = await createExchangeRequest(parsed.data);
      const { exchange, returnedTotal, newTotal, priceDifference, netDue } =
        result;

      await recordAuditLog({
        adminId: session.sub !== "env-admin" ? session.sub : null,
        action: "exchange.created",
        entity: "Exchange",
        entityId: exchange.id,
        metadata: {
          exchangeNumber: exchange.exchangeNumber,
          orderId: parsed.data.orderId,
          returnedTotal,
          newTotal,
          priceDifference,
          netDue,
        },
      });

      let paymobCheckoutUrl: string | null = null;
      let paymobError: string | null = null;

      if (parsed.data.generatePaymentLink && netDue > 0) {
        try {
          const order = await db.order.findUnique({
            where: { id: parsed.data.orderId },
            include: { customer: true },
          });
          if (order) {
            const env = getEnv();
            const origin = (
              env.APP_URL && !env.APP_URL.includes("localhost")
                ? env.APP_URL
                : request.nextUrl.origin
            ).replace(/\/+$/, "");

            const paymobRes = await createPaymobIntention({
              orderNumber: exchange.exchangeNumber,
              amountAed: netDue,
              customer: {
                fullName: order.customer.fullName,
                phone: order.customer.phone,
                email: order.customer.email,
                city: order.customer.city,
              },
              items: [
                {
                  name: `Exchange Balance (${exchange.exchangeNumber})`,
                  amountAed: netDue,
                  quantity: 1,
                },
              ],
              notificationUrl: `${origin}/api/webhooks/paymob`,
              redirectionUrl: `${origin}/payment/result?orderId=${order.id}`,
            });

            if (paymobRes.ok && paymobRes.checkoutUrl) {
              paymobCheckoutUrl = paymobRes.checkoutUrl;
              await recordAuditLog({
                action: "order.paymob_link_created",
                entity: "Order",
                entityId: order.id,
                metadata: {
                  orderNumber: exchange.exchangeNumber,
                  amountAed: netDue,
                  intentionId: paymobRes.intentionId ?? null,
                  checkoutUrl: paymobRes.checkoutUrl,
                  note: `Exchange ${exchange.exchangeNumber} payment link`,
                },
              });
            } else {
              paymobError =
                paymobRes.error ??
                "Unable to generate Paymob link for exchange.";
            }
          }
        } catch (payErr) {
          paymobError =
            payErr instanceof Error
              ? payErr.message
              : "Exchange saved, but failed to generate payment link.";
        }
      }

      return NextResponse.json(
        {
          ok: true,
          exchange,
          returnedTotal,
          newTotal,
          netDue,
          paymobCheckoutUrl,
          paymobError,
        },
        { status: 201 }
      );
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
