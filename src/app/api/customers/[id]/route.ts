import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { customerUpdateSchema } from "@/lib/validation/customer";
import {
  getCustomerById,
  updateCustomer,
} from "@/lib/services/customer.service";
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
  const customer = await getCustomerById(id);
  if (!customer) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, customer });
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
    const parsed = customerUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid customer data." },
        { status: 400 }
      );
    }

    const updated = await updateCustomer(id, parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "customer.updated",
      entity: "Customer",
      entityId: updated.id,
    });

    return NextResponse.json({ ok: true, customer: updated });
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "Another customer already uses this phone number or email."
        : "Unable to update customer.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
