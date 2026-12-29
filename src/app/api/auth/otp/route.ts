import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  createOtpChallengeToken,
  getAdminProfiles,
  OTP_COOKIE_NAME,
  verifyAdminSecurityCode,
  verifyOtpChallengeToken,
} from "@/lib/auth/admin-directory";
import { setAdminSessionCookie } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/services/audit.service";
import { sendEmailViaResend } from "@/lib/integrations/resend";
import {
  isWhatsAppGatewayConfigured,
  sendWhatsAppMessage,
  sendWhatsAppTemplateViaGateway,
} from "@/lib/integrations/whatsapp";
import { getEnv } from "@/lib/env";

const SEND_COOLDOWN_MS = 60 * 1000; // 60 seconds between OTP sends
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_SENDS_PER_WINDOW = 5;
const MAX_VERIFY_FAILURES_PER_WINDOW = 5;

const sendHistory = new Map<string, number[]>();
const verifyFailureHistory = new Map<string, number[]>();

function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}

function pruneOld(timestamps: number[], now: number): number[] {
  return timestamps.filter((t) => now - t < RATE_WINDOW_MS);
}

export async function GET() {
  const env = getEnv();
  const admins = getAdminProfiles().map((a) => ({
    id: a.id,
    name: a.name,
    configured: Boolean(a.email || a.whatsapp),
    requiresSecurityCode: Boolean(a.securityCode),
  }));
  return NextResponse.json({
    ok: true,
    admins,
    securityPrompt:
      env.ADMIN_SECURITY_PROMPT || "Last 4 digits of your Emirates ID",
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "send" | "verify";
      adminId?: string;
      securityCode?: string;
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

      const now = Date.now();
      const clientIp = getClientIp(request);

      if (admin.securityCode) {
        const failures = pruneOld(
          verifyFailureHistory.get(clientIp) ?? [],
          now
        );
        if (failures.length >= MAX_VERIFY_FAILURES_PER_WINDOW) {
          return NextResponse.json(
            {
              error:
                "Too many incorrect security answers. Please wait 15 minutes before trying again.",
            },
            { status: 429 }
          );
        }

        const submittedCode = body.securityCode?.trim() ?? "";
        if (!verifyAdminSecurityCode(admin, submittedCode)) {
          failures.push(now);
          verifyFailureHistory.set(clientIp, failures);
          const remaining = MAX_VERIFY_FAILURES_PER_WINDOW - failures.length;

          await recordAuditLog({
            action: "auth.security_check_failed",
            entity: "AdminSession",
            entityId: admin.id,
            ipAddress: clientIp,
            metadata: {
              authorId: admin.id,
              authorName: admin.name,
              authorEmail: admin.email,
              attemptsRemaining: remaining,
            },
          });

          return NextResponse.json(
            {
              error:
                remaining > 0
                  ? `Incorrect verification answer. ${remaining} attempt(s) remaining.`
                  : "Too many incorrect attempts. Please wait 15 minutes.",
            },
            { status: remaining > 0 ? 401 : 429 }
          );
        }
      }

      const rateKey = `${admin.id}:${clientIp}`;
      const history = pruneOld(sendHistory.get(rateKey) ?? [], now);

      const lastSent = history[history.length - 1];
      if (lastSent && now - lastSent < SEND_COOLDOWN_MS) {
        const cooldownSeconds = Math.ceil(
          (SEND_COOLDOWN_MS - (now - lastSent)) / 1000
        );
        return NextResponse.json(
          {
            error: `Please wait ${cooldownSeconds}s before requesting another OTP.`,
            cooldownSeconds,
          },
          { status: 429 }
        );
      }

      if (history.length >= MAX_SENDS_PER_WINDOW) {
        const oldest = history[0] ?? now;
        const waitMins = Math.max(
          1,
          Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 60000)
        );
        return NextResponse.json(
          {
            error: `Too many OTP requests. Please try again in ${waitMins} minute(s).`,
            cooldownSeconds: Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000),
          },
          { status: 429 }
        );
      }

      history.push(now);
      sendHistory.set(rateKey, history);

      const otp = String(crypto.randomInt(100000, 999999));
      const token = createOtpChallengeToken({ admin, otp });

      let emailPromise: Promise<{ ok: boolean; error?: string }> | null = null;
      if (admin.email) {
        emailPromise = sendEmailViaResend({
          to: admin.email,
          fromName: "Contessa Collection",
          fromEmail: "no-reply@contessacollection.com",
          subject: `Contessa CRM Login OTP: ${otp}`,
          html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf8f5;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="520" cellspacing="0" cellpadding="0" style="max-width:520px;width:100%;background-color:#ffffff;border:1px solid #ece7df;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 18px 32px;text-align:center;border-bottom:1px solid #f2eee8;">
              <img src="https://crm.contessacollection.com/logo/logo.png" alt="Contessa Collection" height="44" style="display:inline-block;height:44px;width:auto;margin-bottom:10px;" />
              <div style="font-size:11px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#9e7419;">
                Authorized Area
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;text-align:center;">
              <h1 style="margin:0 0 8px 0;font-size:20px;font-weight:600;color:#1c1917;">
                Hello ${admin.name},
              </h1>
              <p style="margin:0 0 22px 0;font-size:14px;line-height:1.55;color:#57534e;">
                Use the one-time verification code below to sign in to the Contessa Collection CRM.
              </p>
              <div style="display:inline-block;padding:16px 28px;background-color:#faf8f5;border:1.5px solid #c6972c;border-radius:12px;font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#1c1917;">
                ${otp}
              </div>
              <p style="margin:22px 0 0 0;font-size:12px;line-height:1.5;color:#78716c;">
                This code expires in <strong>10 minutes</strong>.<br/>
                If you did not request this login, please ignore this email and do not share the code.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background-color:#faf8f5;border-top:1px solid #ece7df;text-align:center;font-size:11px;line-height:1.6;color:#78716c;">
              <div>Contessa Collection LLC · Ajman, United Arab Emirates</div>
              <div style="margin-top:2px;font-size:10px;color:#a8a29e;">Developed by <span style="color:#9e7419;font-weight:600;">Faizan Afzal</span></div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
        });
      }

      let whatsappPromise: Promise<{ ok: boolean; error?: string }> | null =
        null;
      if (admin.whatsapp) {
        if (isWhatsAppGatewayConfigured()) {
          whatsappPromise = sendWhatsAppTemplateViaGateway({
            toPhone: admin.whatsapp,
            templateName: getEnv().WHATSAPP_OTP_TEMPLATE_NAME || "admin_otp",
            languageCode: "en",
            bodyParams: [otp],
            urlButtonParams: [otp],
          });
        } else {
          whatsappPromise = sendWhatsAppMessage({
            toPhone: admin.whatsapp,
            bodyText: `Contessa CRM Login OTP for ${admin.name}: *${otp}*\nValid for 10 minutes. Do not share this code.`,
          });
        }
      }

      let [emailRes, whatsappRes] = await Promise.all([
        emailPromise ?? Promise.resolve(null),
        whatsappPromise ?? Promise.resolve(null),
      ]);

      // Retry without urlButtonParams if Meta template has no URL/Copy button
      if (
        whatsappRes &&
        !whatsappRes.ok &&
        admin.whatsapp &&
        isWhatsAppGatewayConfigured()
      ) {
        whatsappRes = await sendWhatsAppTemplateViaGateway({
          toPhone: admin.whatsapp,
          templateName: getEnv().WHATSAPP_OTP_TEMPLATE_NAME || "admin_otp",
          languageCode: "en",
          bodyParams: [otp],
        });
      }

      if (emailRes && !emailRes.ok) {
        console.error("[OTP] Email send failed:", emailRes.error);
      }
      if (whatsappRes && !whatsappRes.ok) {
        console.error("[OTP] WhatsApp send failed:", whatsappRes.error);
      }

      const sentToEmail = Boolean(emailRes?.ok);
      const sentToWhatsApp = Boolean(whatsappRes?.ok);

      if (!sentToEmail && !sentToWhatsApp) {
        return NextResponse.json(
          {
            error:
              whatsappRes?.error ||
              emailRes?.error ||
              "Failed to send OTP via Email or WhatsApp.",
          },
          { status: 502 }
        );
      }

      const res = NextResponse.json({
        ok: true,
        sentToEmail,
        sentToWhatsApp,
        cooldownSeconds: Math.ceil(SEND_COOLDOWN_MS / 1000),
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
      const now = Date.now();
      const clientIp = getClientIp(request);
      const failures = pruneOld(verifyFailureHistory.get(clientIp) ?? [], now);
      if (failures.length >= MAX_VERIFY_FAILURES_PER_WINDOW) {
        const res = NextResponse.json(
          {
            error:
              "Too many incorrect OTP attempts. Please wait 15 minutes before trying again.",
          },
          { status: 429 }
        );
        res.cookies.delete(OTP_COOKIE_NAME);
        return res;
      }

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
        failures.push(now);
        verifyFailureHistory.set(clientIp, failures);
        const remaining = MAX_VERIFY_FAILURES_PER_WINDOW - failures.length;
        const res = NextResponse.json(
          {
            error:
              remaining > 0
                ? `Invalid or expired OTP code. ${remaining} attempt(s) remaining.`
                : "Too many incorrect OTP attempts. Please wait 15 minutes.",
          },
          { status: remaining > 0 ? 401 : 429 }
        );
        if (remaining <= 0) {
          res.cookies.delete(OTP_COOKIE_NAME);
        }
        return res;
      }

      verifyFailureHistory.delete(clientIp);

      await recordAuditLog({
        action: "auth.otp_login",
        entity: "AdminSession",
        entityId: verified.adminId,
        ipAddress: clientIp,
        metadata: {
          authorId: verified.adminId,
          authorName: verified.name,
          authorEmail: verified.email,
          method: "OTP",
        },
      });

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
