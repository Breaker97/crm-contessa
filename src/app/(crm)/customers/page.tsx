import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listCustomers } from "@/lib/services/customer.service";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomersWorkspace } from "@/components/customers/customers-workspace";

export const metadata: Metadata = {
  title: "Customers",
};

async function CustomersContent() {
  await connection();
  const data = await listCustomers({ page: 1, pageSize: 20 });

  return (
    <CustomersWorkspace
      initialItems={data.items}
      initialTotal={data.total}
      initialCountries={data.countries}
    />
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <CustomersContent />
    </Suspense>
  );
}
