import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { getEmployeeBalanceSheet } from "@/lib/services/employee.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId") ?? undefined;
  const transactionType = searchParams.get("transactionType") ?? undefined;
  const search = searchParams.get("search") ?? undefined;

  const data = await getEmployeeBalanceSheet({
    employeeId,
    transactionType,
    search,
  });
  return NextResponse.json({ ok: true, ...data });
}
