import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { salaryTransactionInputSchema } from "@/lib/validation/employee";
import {
  deleteSalaryTransaction,
  updateSalaryTransaction,
} from "@/lib/services/employee.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; txId: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, txId } = await context.params;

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

    const transaction = await updateSalaryTransaction(id, txId, parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "employee.salary_transaction.updated",
      entity: "EmployeeSalaryTransaction",
      entityId: txId,
      metadata: {
        employeeId: id,
        type: transaction.transactionType,
        reason: transaction.reason,
        amount: transaction.amount,
      },
    });

    return NextResponse.json({ ok: true, transaction });
  } catch (err) {
    if (err instanceof Error && err.message === "ROLLBACK_EXPIRED") {
      return NextResponse.json(
        {
          error:
            "This entry is older than 2 days and is locked from editing.",
        },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Unable to update balance sheet entry." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; txId: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, txId } = await context.params;

  try {
    await deleteSalaryTransaction(id, txId);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "employee.salary_transaction.deleted",
      entity: "EmployeeSalaryTransaction",
      entityId: txId,
      metadata: { employeeId: id },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "ROLLBACK_EXPIRED") {
      return NextResponse.json(
        {
          error:
            "This entry is older than 2 days and can no longer be rolled back.",
        },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Unable to delete balance sheet entry." },
      { status: 400 }
    );
  }
}
