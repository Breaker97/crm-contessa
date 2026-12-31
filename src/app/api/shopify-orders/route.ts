import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { listShopifyOrders } from "@/lib/services/shopify-order.service";

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const tab =
    searchParams.get("tab") === "fulfilled" ? "fulfilled" : "unfulfilled";
  const search = searchParams.get("search") ?? undefined;
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, Number(searchParams.get("pageSize") ?? "50") || 50)
  );

  try {
    const data = await listShopifyOrders({ tab, search, page, pageSize });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/shopify-orders error:", err);
    return NextResponse.json(
      { error: "Unable to load Shopify orders." },
      { status: 500 }
    );
  }
}
