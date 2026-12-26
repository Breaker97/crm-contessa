import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateAdmin } from "@/lib/auth/admin";
import { verifySecurityChallenge } from "@/lib/auth/challenge";
import { setAdminSessionCookie } from "@/lib/auth/session";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLogin,
} from "@/lib/auth/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  challengeToken: z.string().min(1, "Security challenge is required."),
  challengeAnswer: z.string().trim().min(1, "Please answer the security check."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid login credentials.",
        },
        { status: 400 }
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ipAddress = forwardedFor?.split(",")[0]?.trim() || "unknown";
    const rateKey = `${ipAddress}:${parsed.data.email.toLowerCase()}`;

    const limit = await checkLoginRateLimit(rateKey);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Try again in ${Math.ceil(
            limit.retryAfterSeconds / 60
          )} minute(s).`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    const challengeCheck = verifySecurityChallenge(
      parsed.data.challengeToken,
      parsed.data.challengeAnswer
    );
    if (!challengeCheck.ok) {
      await recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: challengeCheck.error ?? "Security check failed." },
        { status: 400 }
      );
    }

    const result = await authenticateAdmin(
      parsed.data.email,
      parsed.data.password,
      ipAddress
    );

    if (!result.ok) {
      await recordFailedLogin(rateKey);
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    await clearLoginRateLimit(rateKey);
    await setAdminSessionCookie(result.admin);

    return NextResponse.json({
      ok: true,
      admin: {
        email: result.admin.email,
        name: result.admin.name,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 400 }
    );
  }
}
