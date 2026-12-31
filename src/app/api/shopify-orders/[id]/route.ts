import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { updateShopifyOrderMeta } from "@/lib/services/shopify-order.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = (await request.json()) as {
      isUrgent?: boolean;
      expectedDeliveryDate?: string | null;
      customLabel?: string | null;
      internalNotes?: string | null;
    };
    const updated = await updateShopifyOrderMeta(id, body);
    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    console.error("PATCH /api/shopify-orders/[id] error:", err);
    return NextResponse.json(
      { error: "Unable to update Shopify order." },
      { status: 500 }
    );
  }
}
