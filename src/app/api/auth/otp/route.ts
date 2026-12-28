import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  createOtpChallengeToken,
  getAdminProfiles,
  OTP_COOKIE_NAME,
  verifyOtpChallengeToken,
} from "@/lib/auth/admin-directory";
import { setAdminSessionCookie } from "@/lib/auth/session";
import { sendEmailViaResend } from "@/lib/integrations/resend";
import { sendWhatsAppMessage } from "@/lib/integrations/whatsapp";

export async function GET() {
  const admins = getAdminProfiles().map((a) => ({
    id: a.id,
    name: a.name,
    configured: Boolean(a.email || a.whatsapp),
  }));
  return NextResponse.json({ ok: true, admins });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "send" | "verify";
      adminId?: string;
      otp?: string;
    };

    if (body.action === "send") {
      const admin = getAdminProfiles().find((a) => a.id === body.adminId);
      if (!admin) {
        return NextResponse.json(
          { error: "Selected administrator was not found." },
          { status: 404 }
        );
      }

      if (!admin.email && !admin.whatsapp) {
        return NextResponse.json(
          {
            error: `${admin.name}'s email and WhatsApp are not configured in environment variables yet.`,
          },
          { status: 400 }
        );
      }

      const otp = String(crypto.randomInt(100000, 999999));
      const token = createOtpChallengeToken({ admin, otp });

      const tasks: Promise<unknown>[] = [];
      if (admin.email) {
        tasks.push(
          sendEmailViaResend({
            to: admin.email,
            subject: `Contessa CRM Login OTP: ${otp}`,
            html: `<div style="font-family:sans-serif;padding:24px;color:#1c1917;">
              <h2 style="margin:0 0 8px;">Contessa Collection CRM</h2>
              <p style="margin:0 0 16px;">Hello ${admin.name}, your one-time login code is:</p>
              <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 20px;background:#faf8f5;border:1px solid #e7e5e4;border-radius:10px;display:inline-block;">${otp}</div>
              <p style="margin:16px 0 0;font-size:12px;color:#78716c;">Valid for 10 minutes. Do not share this code.</p>
            </div>`,
          })
        );
      }

      if (admin.whatsapp) {
        tasks.push(
          sendWhatsAppMessage({
            toPhone: admin.whatsapp,
            bodyText: `Contessa CRM Login OTP for ${admin.name}: *${otp}*\nValid for 10 minutes. Do not share this code.`,
          })
        );
      }

      await Promise.allSettled(tasks);

      const res = NextResponse.json({
        ok: true,
        sentToEmail: Boolean(admin.email),
        sentToWhatsApp: Boolean(admin.whatsapp),
      });
      res.cookies.set(OTP_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 600,
      });
      return res;
    }

    if (body.action === "verify") {
      const otpCookie = request.cookies.get(OTP_COOKIE_NAME)?.value;
      const submittedOtp = body.otp?.trim() ?? "";
      if (!otpCookie || !submittedOtp) {
        return NextResponse.json(
          { error: "Please enter the 6-digit OTP code." },
          { status: 400 }
        );
      }

      const verified = verifyOtpChallengeToken(otpCookie, submittedOtp);
      if (!verified.valid) {
        return NextResponse.json(
          { error: "Invalid or expired OTP code. Please try again." },
          { status: 401 }
        );
      }

      await setAdminSessionCookie({
        sub: verified.adminId,
        email: verified.email,
        name: verified.name,
        role: "admin",
      });

      const res = NextResponse.json({
        ok: true,
        admin: { name: verified.name, email: verified.email },
      });
      res.cookies.delete(OTP_COOKIE_NAME);
      return res;
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/auth/otp error:", err);
    return NextResponse.json(
      { error: "Unable to process OTP login." },
      { status: 500 }
    );
  }
}
