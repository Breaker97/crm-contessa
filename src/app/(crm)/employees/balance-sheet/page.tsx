import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getEmployeeBalanceSheet } from "@/lib/services/employee.service";
import { Skeleton } from "@/components/ui/skeleton";
import { BalanceSheetWorkspace } from "@/components/employees/balance-sheet-workspace";

export const metadata: Metadata = {
  title: "Employee Salary Balance Sheet",
};

async function BalanceSheetContent() {
  await connection();
  const data = await getEmployeeBalanceSheet();

  return (
    <BalanceSheetWorkspace
      initialSummaries={data.employeeSummaries}
      initialTransactions={data.transactions}
      initialTotals={data.totals}
    />
  );
}

export default function EmployeeBalanceSheetPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-14 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <BalanceSheetContent />
    </Suspense>
  );
}
