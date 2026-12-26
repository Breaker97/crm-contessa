import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { employeeInputSchema } from "@/lib/validation/employee";
import {
  getEmployeeById,
  updateEmployee,
} from "@/lib/services/employee.service";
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
  const employee = await getEmployeeById(id);
  if (!employee) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, employee });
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
    const parsed = employeeInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid employee data." },
        { status: 400 }
      );
    }

    const updated = await updateEmployee(id, parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "employee.updated",
      entity: "Employee",
      entityId: updated.id,
    });

    return NextResponse.json({ ok: true, employee: updated });
  } catch {
    return NextResponse.json(
      { error: "Unable to update employee." },
      { status: 400 }
    );
  }
}
