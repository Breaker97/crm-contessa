import crypto from "crypto";
import { getEnv } from "@/lib/env";

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  securityCode: string;
}

export const OTP_COOKIE_NAME = "contessa_admin_otp";
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function getAdminProfiles(): AdminProfile[] {
  const env = getEnv();
  return [
    {
      id: "admin-1",
      name: env.ADMIN_1_NAME || "Faizan",
      email: env.ADMIN_1_EMAIL.trim(),
      whatsapp: env.ADMIN_1_WHATSAPP.trim(),
      securityCode: env.ADMIN_1_SECURITY_CODE.trim(),
    },
    {
      id: "admin-2",
      name: env.ADMIN_2_NAME || "Shahnaz",
      email: env.ADMIN_2_EMAIL.trim(),
      whatsapp: env.ADMIN_2_WHATSAPP.trim(),
      securityCode: env.ADMIN_2_SECURITY_CODE.trim(),
    },
    {
      id: "admin-3",
      name: env.ADMIN_3_NAME || "Malik Asad",
      email: env.ADMIN_3_EMAIL.trim(),
      whatsapp: env.ADMIN_3_WHATSAPP.trim(),
      securityCode: env.ADMIN_3_SECURITY_CODE.trim(),
    },
  ];
}

export function verifyAdminSecurityCode(
  admin: AdminProfile,
  submitted: string
): boolean {
  const expected = admin.securityCode.replace(/[\s-]/g, "").toLowerCase();
  if (!expected) return true;
  const actual = submitted.replace(/[\s-]/g, "").toLowerCase();
  if (!actual || actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

function hashOtp(otp: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(otp).digest("hex");
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function createOtpChallengeToken(params: {
  admin: AdminProfile;
  otp: string;
}): string {
  const env = getEnv();
  const payload = {
    adminId: params.admin.id,
    name: params.admin.name,
    email: params.admin.email || `${params.admin.id}@contessacollection.com`,
    otpHash: hashOtp(params.otp, env.AUTH_SECRET),
    exp: Date.now() + OTP_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64, env.AUTH_SECRET);
  return `${payloadB64}.${sig}`;
}

export function verifyOtpChallengeToken(
  token: string,
  submittedOtp: string
): { valid: true; adminId: string; name: string; email: string } | { valid: false } {
  try {
    const [payloadB64, sig] = token.split(".");
    if (!payloadB64 || !sig) return { valid: false };

    const env = getEnv();
    const expectedSig = signPayload(payloadB64, env.AUTH_SECRET);
    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return { valid: false };
    }

    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as {
      adminId: string;
      name: string;
      email: string;
      otpHash: string;
      exp: number;
    };

    if (!decoded.exp || Date.now() > decoded.exp) {
      return { valid: false };
    }

    const submittedHash = hashOtp(submittedOtp.trim(), env.AUTH_SECRET);
    if (
      submittedHash.length !== decoded.otpHash.length ||
      !crypto.timingSafeEqual(
        Buffer.from(submittedHash),
        Buffer.from(decoded.otpHash)
      )
    ) {
      return { valid: false };
    }

    return {
      valid: true,
      adminId: decoded.adminId,
      name: decoded.name,
      email: decoded.email,
    };
  } catch {
    return { valid: false };
  }
}
