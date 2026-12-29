import { after, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { deliveryCreateSchema } from "@/lib/validation/shipping";
import { createDelivery, listDeliveries } from "@/lib/services/shipping.service";
import { dispatchOrderFulfilledNotifications } from "@/lib/services/communications.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const courier = searchParams.get("courier") ?? undefined;
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;

  try {
    const data = await listDeliveries({
      search,
      status,
      courier,
      page,
      pageSize,
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/shipping error:", err);
    return NextResponse.json(
      { error: "Unable to load shipments." },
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
    const parsed = deliveryCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid shipment data." },
        { status: 400 }
      );
    }

    const delivery = await createDelivery(parsed.data);

    after(async () => {
      try {
        await dispatchOrderFulfilledNotifications({
          orderId: delivery.orderId,
          courierName: delivery.courierName,
          trackingNumber: delivery.trackingNumber,
        });
      } catch (notifyErr) {
        console.error("Order fulfilled notification error:", notifyErr);
      }
    });

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "shipping.delivery_created",
      entity: "Delivery",
      entityId: delivery.id,
      metadata: {
        orderId: delivery.orderId,
        courierName: delivery.courierName,
        trackingNumber: delivery.trackingNumber,
      },
    });

    return NextResponse.json({ ok: true, delivery }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Unable to create shipment.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
