import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { generateInvoiceForOrder } from "@/lib/services/order.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const invoice = await generateInvoiceForOrder(id);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "invoice.generated",
      entity: "Invoice",
      entityId: invoice.id,
      metadata: { orderId: id, invoiceNumber: invoice.invoiceNumber },
    });

    return NextResponse.json({ ok: true, invoice });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to generate invoice." },
      { status: 400 }
    );
  }
}
