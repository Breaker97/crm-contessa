import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { getShippableOrderOptions } from "@/lib/services/shipping.service";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const orders = await getShippableOrderOptions();
    return NextResponse.json({ ok: true, orders });
  } catch {
    return NextResponse.json(
      { error: "Unable to load shippable orders." },
      { status: 500 }
    );
  }
}
