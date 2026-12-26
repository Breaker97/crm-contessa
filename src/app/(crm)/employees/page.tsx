import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listEmployees } from "@/lib/services/employee.service";
import { Skeleton } from "@/components/ui/skeleton";
import { EmployeesWorkspace } from "@/components/employees/employees-workspace";

export const metadata: Metadata = {
  title: "Employees",
};

async function EmployeesContent() {
  await connection();
  const data = await listEmployees({ page: 1, pageSize: 20 });

  return (
    <EmployeesWorkspace
      initialItems={data.items}
      initialTotal={data.total}
      initialDepartments={data.departments}
      initialSummary={data.summary}
    />
  );
}

export default function EmployeesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-14 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <EmployeesContent />
    </Suspense>
  );
}
