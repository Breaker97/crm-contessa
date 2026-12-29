import { after, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { deliveryUpdateSchema } from "@/lib/validation/shipping";
import { updateDeliveryStatus } from "@/lib/services/shipping.service";
import { dispatchOrderDeliveredNotifications } from "@/lib/services/communications.service";
import { recordAuditLog } from "@/lib/services/audit.service";
import { db } from "@/lib/db";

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
    const parsed = deliveryUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status update." },
        { status: 400 }
      );
    }

    const existingDelivery =
      parsed.data.status === "DELIVERED"
        ? await db.delivery.findUnique({
            where: { id },
            select: { status: true },
          })
        : null;

    const delivery = await updateDeliveryStatus({
      id,
      status: parsed.data.status,
      trackingNumber: parsed.data.trackingNumber,
      notes: parsed.data.notes,
    });

    if (
      parsed.data.status === "DELIVERED" &&
      existingDelivery &&
      existingDelivery.status !== "DELIVERED"
    ) {
      after(async () => {
        try {
          await dispatchOrderDeliveredNotifications({
            orderId: delivery.orderId,
            courierName: delivery.courierName,
            trackingNumber: delivery.trackingNumber,
          });
        } catch (notifyErr) {
          console.error("Order delivered notification error:", notifyErr);
        }
      });
    }

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "shipping.status_updated",
      entity: "Delivery",
      entityId: delivery.id,
      metadata: {
        orderId: delivery.orderId,
        courierName: delivery.courierName,
        trackingNumber: delivery.trackingNumber,
        status: delivery.status,
      },
    });

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "order.delivery_updated",
      entity: "Order",
      entityId: delivery.orderId,
      metadata: {
        courierName: delivery.courierName,
        trackingNumber: delivery.trackingNumber,
        status: delivery.status,
      },
    });

    return NextResponse.json({ ok: true, delivery });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Shipment not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Unable to update shipment." },
      { status: 400 }
    );
  }
}
