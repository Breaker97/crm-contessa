import { ContessaPageSkeleton } from "@/components/crm/contessa-loader";
import { Suspense } from "react";
import { isFaizanAdmin, requireAdminSession } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminSession();

  return (
    <AppShell
      adminName={session.name}
      adminEmail={session.email}
      isFaizan={isFaizanAdmin(session)}
    >
      {children}
    </AppShell>
  );
}

export default function CrmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ContessaPageSkeleton />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
