import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  getProductSyncSummary,
  syncShopifyProducts,
} from "@/lib/services/product-sync.service";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await getProductSyncSummary();
    return NextResponse.json({ ok: true, ...summary });
  } catch {
    return NextResponse.json(
      { error: "Unable to fetch sync status." },
      { status: 500 }
    );
  }
}

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await syncShopifyProducts(session.email);
  return NextResponse.json(
    {
      ok: result.status !== "FAILED",
      syncLog: result,
    },
    { status: result.status === "FAILED" ? 502 : 200 }
  );
}
