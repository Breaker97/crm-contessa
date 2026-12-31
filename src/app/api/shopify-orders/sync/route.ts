import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { syncShopifyOrders } from "@/lib/services/shopify-order.service";

export const maxDuration = 60;

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await syncShopifyOrders();
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Shopify order sync failed.";
    console.error("POST /api/shopify-orders/sync error:", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
