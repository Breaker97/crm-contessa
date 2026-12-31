import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { recordAuditLog } from "@/lib/services/audit.service";

const bulkPayrollSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Month must be YYYY-MM"),
  employeeIds: z.array(z.string().min(1)).min(1, "Select at least one employee"),
  notes: z.string().max(300).optional(),
});

function formatMonthLabel(ym: string): string {
  const [yStr, mStr] = ym.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const raw = await request.json();
    const parsed = bulkPayrollSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payroll request." },
        { status: 400 }
      );
    }

    const { month, employeeIds, notes } = parsed.data;
    const monthLabel = formatMonthLabel(month);
    const reason = `${monthLabel} Monthly Salary`;

    const uniqueIds = Array.from(new Set(employeeIds));
    const [employees, existingForMonth] = await Promise.all([
      db.employee.findMany({
        where: { id: { in: uniqueIds } },
        select: {
          id: true,
          fullName: true,
          basicSalary: true,
          employmentStatus: true,
        },
      }),
      db.employeeSalaryTransaction.findMany({
        where: {
          employeeId: { in: uniqueIds },
          transactionType: "ADDITION",
          reason,
        },
        select: { employeeId: true },
      }),
    ]);

    const alreadyPostedSet = new Set(existingForMonth.map((r) => r.employeeId));
    const txDate = new Date();
    const toCreate: {
      employeeId: string;
      transactionType: "ADDITION";
      reason: string;
      amount: number;
      transactionDate: Date;
      notes: string | null;
    }[] = [];

    let skippedExisting = 0;
    let skippedInactiveOrZero = 0;

    for (const emp of employees) {
      if (alreadyPostedSet.has(emp.id)) {
        skippedExisting++;
        continue;
      }
      const salary = Number(emp.basicSalary);
      if (
        emp.employmentStatus === "RESIGNED" ||
        emp.employmentStatus === "TERMINATED" ||
        salary <= 0
      ) {
        skippedInactiveOrZero++;
        continue;
      }
      toCreate.push({
        employeeId: emp.id,
        transactionType: "ADDITION",
        reason,
        amount: salary,
        transactionDate: txDate,
        notes: notes?.trim() || `Bulk payroll posted for ${monthLabel}`,
      });
    }

    if (toCreate.length > 0) {
      await db.employeeSalaryTransaction.createMany({ data: toCreate });
    }

    const totalPostedAmount = Number(
      toCreate.reduce((s, r) => s + r.amount, 0).toFixed(2)
    );

    await recordAuditLog({
      action: "employee.bulk_payroll_run",
      entity: "EmployeeSalaryTransaction",
      metadata: {
        month,
        reason,
        createdCount: toCreate.length,
        skippedExisting,
        skippedInactiveOrZero,
        totalPostedAmount,
      },
    });

    return NextResponse.json({
      ok: true,
      monthLabel,
      createdCount: toCreate.length,
      skippedExisting,
      skippedInactiveOrZero,
      totalPostedAmount,
    });
  } catch (err) {
    console.error("POST /api/employees/bulk-payroll error:", err);
    return NextResponse.json(
      { error: "Unable to run bulk payroll." },
      { status: 500 }
    );
  }
}
