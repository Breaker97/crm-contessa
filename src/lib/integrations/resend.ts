import { getEnv } from "@/lib/env";

export interface ResendSendResult {
  ok: boolean;
  providerId?: string;
  error?: string;
}

/**
 * Sends transactional email via Resend's HTTPS REST API (no SMTP required).
 */
export async function sendEmailViaResend(params: {
  to: string;
  subject: string;
  html: string;
  fromName?: string;
  fromEmail?: string;
}): Promise<ResendSendResult> {
  const env = getEnv();
  if (!env.EMAIL_API_KEY || !env.EMAIL_FROM_ADDRESS) {
    return {
      ok: false,
      error: "EMAIL_API_KEY or EMAIL_FROM_ADDRESS is not configured in .env.",
    };
  }

  const rawFrom = (params.fromEmail?.trim() || env.EMAIL_FROM_ADDRESS).trim();
  const displayName = params.fromName?.trim() || "Contessa Collection";
  const from = rawFrom.includes("<")
    ? rawFrom
    : `${displayName} <${rawFrom}>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.EMAIL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
      cache: "no-store",
    });

    const data = (await res.json()) as { id?: string; message?: string };
    if (!res.ok) {
      return {
        ok: false,
        error: data.message ?? `Resend API error (${res.status})`,
      };
    }

    return { ok: true, providerId: data.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to reach Resend API.",
    };
  }
}
