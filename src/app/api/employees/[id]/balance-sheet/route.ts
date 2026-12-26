import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { salaryTransactionInputSchema } from "@/lib/validation/employee";
import {
  createSalaryTransaction,
  getEmployeeBalanceSheet,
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
  const data = await getEmployeeBalanceSheet({ employeeId: id });
  return NextResponse.json({ ok: true, ...data });
}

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
    const parsed = salaryTransactionInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid balance sheet entry.",
        },
        { status: 400 }
      );
    }

    const transaction = await createSalaryTransaction(id, parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "employee.salary_transaction.created",
      entity: "EmployeeSalaryTransaction",
      entityId: transaction.id,
      metadata: {
        employeeId: id,
        type: transaction.transactionType,
        reason: transaction.reason,
        amount: transaction.amount,
      },
    });

    return NextResponse.json({ ok: true, transaction }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error && err.message === "NOT_FOUND"
        ? "Employee not found."
        : "Unable to record balance sheet entry.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
