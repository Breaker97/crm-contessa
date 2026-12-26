import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { customerCreateSchema } from "@/lib/validation/customer";
import {
  createCustomer,
  findPotentialDuplicates,
  listCustomers,
} from "@/lib/services/customer.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const country = searchParams.get("country") ?? undefined;
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(searchParams.get("pageSize") ?? "20") || 20;

  try {
    const data = await listCustomers({ search, country, page, pageSize });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/customers error:", err);
    return NextResponse.json(
      { error: "Unable to load customers." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = customerCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid customer data." },
        { status: 400 }
      );
    }

    const duplicates = await findPotentialDuplicates({
      phone: parsed.data.phone,
      whatsapp: parsed.data.whatsapp,
      email: parsed.data.email,
    });

    if (duplicates.length > 0 && !parsed.data.allowDuplicateOverride) {
      return NextResponse.json(
        {
          error: "Potential duplicate customer found.",
          code: "DUPLICATE_REVIEW_REQUIRED",
          duplicates,
        },
        { status: 409 }
      );
    }

    const created = await createCustomer(parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "customer.created",
      entity: "Customer",
      entityId: created.id,
      metadata: { fullName: created.fullName, phone: created.phone },
    });

    return NextResponse.json({ ok: true, customer: created }, { status: 201 });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "A customer with this exact phone number or email already exists."
        : "Unable to create customer.";
    console.error("POST /api/customers error:", err);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
