import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { orderCreateSchema } from "@/lib/validation/order";
import { createOrder, listOrders } from "@/lib/services/order.service";
import { recordAuditLog } from "@/lib/services/audit.service";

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

export async function POST(request: Request) {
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

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "order.created",
      entity: "Order",
      entityId: created.id,
      metadata: {
        orderNumber: created.orderNumber,
        totalAmount: Number(created.totalAmount),
      },
    });

    return NextResponse.json({ ok: true, order: created }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to create order.";
    console.error("POST /api/orders error:", err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
