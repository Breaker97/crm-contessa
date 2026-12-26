import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getAdminSession } from "@/lib/auth/session";
import { processDueUrgentReminders } from "@/lib/services/urgent-reminder.service";

export async function POST(request: Request) {
  const env = getEnv();
  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.replace(/^Bearer\s+/i, "").trim();

  const validCron =
    Boolean(env.CRON_SECRET) && bearerToken === env.CRON_SECRET;
  const session = validCron ? null : await getAdminSession();

  if (!validCron && !session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await processDueUrgentReminders();
  return NextResponse.json({ ok: true, ...result });
}
