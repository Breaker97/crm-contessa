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

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { offset?: number; limit?: number; syncLogId?: string } = {};
  try {
    const text = await request.text();
    if (text) {
      body = JSON.parse(text) as typeof body;
    }
  } catch {
    body = {};
  }

  const result = await syncShopifyProducts(session.email, {
    offset: body.offset,
    limit: body.limit,
    syncLogId: body.syncLogId,
  });
  return NextResponse.json(
    {
      ok: result.syncLog.status !== "FAILED",
      done: result.done,
      nextOffset: result.nextOffset,
      totalFetched: result.totalFetched,
      syncLog: result.syncLog,
    },
    { status: result.syncLog.status === "FAILED" ? 502 : 200 }
  );
}
