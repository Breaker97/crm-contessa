import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getEmployeeById } from "@/lib/services/employee.service";
import { Skeleton } from "@/components/ui/skeleton";
import { EmployeeDetailView } from "@/components/employees/employee-detail-view";

export const metadata: Metadata = {
  title: "Employee Profile",
};

async function EmployeeDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const employee = await getEmployeeById(id);
  if (!employee) {
    notFound();
  }
  return <EmployeeDetailView employee={employee} />;
}

export default function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <EmployeeDetailContent params={params} />
    </Suspense>
  );
}
