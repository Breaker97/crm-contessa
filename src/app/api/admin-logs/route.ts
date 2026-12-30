import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession, isFaizanAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";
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

export async function DELETE(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isFaizanAdmin(session)) {
    return NextResponse.json(
      { error: "Forbidden — Only Faizan can clear admin logs." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") ?? "";
  const now = Date.now();

  let where: { createdAt?: { lt?: Date; gte?: Date } } | null = null;
  if (scope === "older_24h") {
    where = { createdAt: { lt: new Date(now - 24 * 60 * 60 * 1000) } };
  } else if (scope === "last_24h") {
    where = { createdAt: { gte: new Date(now - 24 * 60 * 60 * 1000) } };
  } else if (scope === "older_7d") {
    where = { createdAt: { lt: new Date(now - 7 * 24 * 60 * 60 * 1000) } };
  } else if (scope === "older_30d") {
    where = { createdAt: { lt: new Date(now - 30 * 24 * 60 * 60 * 1000) } };
  } else if (scope === "all") {
    where = {};
  } else {
    return NextResponse.json(
      { error: "Invalid clear scope." },
      { status: 400 }
    );
  }

  try {
    const result = await db.auditLog.deleteMany({ where });
    return NextResponse.json({
      ok: true,
      deletedCount: result.count,
      scope,
    });
  } catch (err) {
    console.error("DELETE /api/admin-logs error:", err);
    return NextResponse.json(
      { error: "Unable to clear admin logs." },
      { status: 500 }
    );
  }
}
