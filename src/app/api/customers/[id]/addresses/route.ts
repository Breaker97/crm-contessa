import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { addressInputSchema } from "@/lib/validation/customer";
import { addCustomerAddress } from "@/lib/services/customer.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function POST(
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
    const parsed = addressInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid address data." },
        { status: 400 }
      );
    }

    const address = await addCustomerAddress(id, parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "customer.address_added",
      entity: "CustomerAddress",
      entityId: address.id,
      metadata: { customerId: id },
    });

    return NextResponse.json({ ok: true, address }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to add delivery address." },
      { status: 400 }
    );
  }
}
