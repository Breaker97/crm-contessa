import { NextResponse } from "next/server";
import { createSecurityChallenge } from "@/lib/auth/challenge";

export async function GET() {
  const challenge = createSecurityChallenge();
  return NextResponse.json(challenge, {
    headers: { "Cache-Control": "no-store" },
  });
}
