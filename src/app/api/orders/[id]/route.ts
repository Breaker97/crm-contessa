import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { orderStatusUpdateSchema } from "@/lib/validation/order";
import { getOrderById, updateOrderStatus } from "@/lib/services/order.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const order = await getOrderById(id);
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, order });
}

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
    const parsed = orderStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status update." },
        { status: 400 }
      );
    }

    const updated = await updateOrderStatus({
      id,
      status: parsed.data.status,
      isUrgent: parsed.data.isUrgent,
      expectedDeliveryDate: parsed.data.expectedDeliveryDate,
      customLabel: parsed.data.customLabel,
      cancellationReason: parsed.data.cancellationReason,
      tailoringNotes: parsed.data.tailoringNotes,
      internalNotes: parsed.data.internalNotes,
      discountAmount: parsed.data.discountAmount,
      shippingFee: parsed.data.shippingFee,
      items: parsed.data.items,
    });

    const action = parsed.data.items
      ? "order.items_updated"
      : parsed.data.isUrgent !== undefined ||
          parsed.data.expectedDeliveryDate !== undefined ||
          parsed.data.customLabel !== undefined
        ? "order.details_updated"
        : "order.status_updated";

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action,
      entity: "Order",
      entityId: updated.id,
      metadata: {
        status: updated.status,
        totalAmount: Number(updated.totalAmount),
        customLabel: updated.customLabel,
        authorName: session.name,
      },
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to update order." },
      { status: 400 }
    );
  }
}
