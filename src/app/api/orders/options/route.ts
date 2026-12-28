import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { getOrderCreationOptions } from "@/lib/services/order.service";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const options = await getOrderCreationOptions();
    return NextResponse.json(
      { ok: true, ...options },
      {
        headers: {
          "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load order options." },
      { status: 500 }
    );
  }
}
