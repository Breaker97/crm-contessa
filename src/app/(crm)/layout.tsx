import { Suspense } from "react";
import { requireAdminSession } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminSession();

  return (
    <AppShell adminName={session.name} adminEmail={session.email}>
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
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
          Loading Contessa CRM...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
