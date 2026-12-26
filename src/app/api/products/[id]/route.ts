import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { customProductUpdateSchema } from "@/lib/validation/product";
import {
  deleteCustomProduct,
  getProductById,
  updateCustomProduct,
} from "@/lib/services/product.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const product = await getProductById(id);
  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, product });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = customProductUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product data." },
        { status: 400 }
      );
    }

    const updated = await updateCustomProduct(id, parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "product.custom_updated",
      entity: "Product",
      entityId: updated.id,
    });

    return NextResponse.json({ ok: true, product: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "READ_ONLY_SHOPIFY") {
      return NextResponse.json(
        { error: "Shopify products are read-only and cannot be edited in CRM." },
        { status: 403 }
      );
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to update product." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    await deleteCustomProduct(id);
    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "product.custom_deleted",
      entity: "Product",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "READ_ONLY_SHOPIFY") {
      return NextResponse.json(
        { error: "Shopify products are read-only and cannot be deleted." },
        { status: 403 }
      );
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to delete product." },
      { status: 400 }
    );
  }
}
