import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { duplicateCheckSchema } from "@/lib/validation/customer";
import { findPotentialDuplicates } from "@/lib/services/customer.service";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = duplicateCheckSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ duplicates: [] });
    }

    const duplicates = await findPotentialDuplicates(parsed.data);
    return NextResponse.json({ ok: true, duplicates });
  } catch {
    return NextResponse.json({ duplicates: [] });
  }
}
