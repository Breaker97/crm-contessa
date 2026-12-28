import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession, isFaizanAdmin } from "@/lib/auth/session";
import { listAuditLogs } from "@/lib/services/audit.service";

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isFaizanAdmin(session)) {
    return NextResponse.json(
      { error: "Forbidden — Admin Logs are restricted to Faizan." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const author = searchParams.get("author") ?? undefined;
  const limit = Number(searchParams.get("limit") ?? "120") || 120;

  try {
    const data = await listAuditLogs({ search, author, limit });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/admin-logs error:", err);
    return NextResponse.json(
      { error: "Unable to load admin logs." },
      { status: 500 }
    );
  }
}
