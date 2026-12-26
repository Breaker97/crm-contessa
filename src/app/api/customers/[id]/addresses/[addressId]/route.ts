import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { addressInputSchema } from "@/lib/validation/customer";
import {
  deleteCustomerAddress,
  updateCustomerAddress,
} from "@/lib/services/customer.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; addressId: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, addressId } = await context.params;

  try {
    const body = await request.json();
    const parsed = addressInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid address." },
        { status: 400 }
      );
    }

    const address = await updateCustomerAddress(id, addressId, parsed.data);
    return NextResponse.json({ ok: true, address });
  } catch {
    return NextResponse.json(
      { error: "Unable to update delivery address." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; addressId: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, addressId } = await context.params;

  try {
    await deleteCustomerAddress(id, addressId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to delete delivery address." },
      { status: 400 }
    );
  }
}
