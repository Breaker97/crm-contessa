import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { employeeInputSchema } from "@/lib/validation/employee";
import { createEmployee, listEmployees } from "@/lib/services/employee.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const department = searchParams.get("department") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;

  try {
    const data = await listEmployees({
      search,
      department,
      status,
      page,
      pageSize,
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/employees error:", err);
    return NextResponse.json(
      { error: "Unable to load employees." },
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
    const parsed = employeeInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid employee data." },
        { status: 400 }
      );
    }

    const employee = await createEmployee(parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "employee.created",
      entity: "Employee",
      entityId: employee.id,
      metadata: {
        employeeCode: employee.employeeCode,
        fullName: employee.fullName,
      },
    });

    return NextResponse.json({ ok: true, employee }, { status: 201 });
  } catch (err) {
    console.error("POST /api/employees error:", err);
    return NextResponse.json(
      { error: "Unable to create employee." },
      { status: 400 }
    );
  }
}
