import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { getPayableOrderOptions } from "@/lib/services/payment.service";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const orders = await getPayableOrderOptions();
    return NextResponse.json({ ok: true, orders });
  } catch {
    return NextResponse.json(
      { error: "Unable to load orders." },
      { status: 500 }
    );
  }
}
