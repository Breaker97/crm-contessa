import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { customProductCreateSchema } from "@/lib/validation/product";
import {
  createCustomProduct,
  listProducts,
} from "@/lib/services/product.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const sourceType = searchParams.get("sourceType") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(searchParams.get("pageSize") ?? "24") || 24;

  try {
    const data = await listProducts({
      search,
      sourceType,
      status,
      page,
      pageSize,
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json(
      { error: "Unable to load products." },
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
    const parsed = customProductCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product data." },
        { status: 400 }
      );
    }

    const created = await createCustomProduct(parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "product.custom_created",
      entity: "Product",
      entityId: created.id,
      metadata: { title: created.title },
    });

    return NextResponse.json({ ok: true, product: created }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "A product or variant with that SKU already exists."
        : "Unable to create custom product.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
