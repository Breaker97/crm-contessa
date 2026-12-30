import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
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
    <Suspense fallback={<ContessaPageSkeleton />}>
      <EmployeesContent />
    </Suspense>
  );
}
