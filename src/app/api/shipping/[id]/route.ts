import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { deliveryUpdateSchema } from "@/lib/validation/shipping";
import { updateDeliveryStatus } from "@/lib/services/shipping.service";
import { recordAuditLog } from "@/lib/services/audit.service";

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

    const delivery = await updateDeliveryStatus({
      id,
      status: parsed.data.status,
      trackingNumber: parsed.data.trackingNumber,
      notes: parsed.data.notes,
    });

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "shipping.status_updated",
      entity: "Delivery",
      entityId: delivery.id,
      metadata: { status: delivery.status },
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
