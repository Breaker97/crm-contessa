import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { pingRedis } from "@/lib/queue/redis";
import { isR2Configured } from "@/lib/storage/r2";

export async function GET() {
  let database = false;
  try {
    await db.$queryRaw`SELECT 1`;
    database = true;
  } catch {
    database = false;
  }

  const redis = await pingRedis();
  const r2Configured = isR2Configured();

  return NextResponse.json({
    status: "ok",
    service: "contessa-collection-crm",
    timestamp: new Date().toISOString(),
    checks: {
      database: database ? "connected" : "disconnected",
      redis: redis ? "connected" : "disconnected",
      r2Storage: r2Configured ? "configured" : "not_configured",
    },
  });
}
