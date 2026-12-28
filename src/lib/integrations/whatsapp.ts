import { getEnv } from "@/lib/env";

export interface WhatsAppSendResult {
  ok: boolean;
  providerId?: string;
  error?: string;
}

/**
 * Sends a WhatsApp message via Meta WhatsApp Cloud API when configured in .env.
 * Falls back cleanly if WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN are not set.
 */
export async function sendWhatsAppMessage(params: {
  toPhone: string;
  bodyText: string;
}): Promise<WhatsAppSendResult> {
  const env = getEnv();
  if (!env.WHATSAPP_PHONE_NUMBER_ID || !env.WHATSAPP_ACCESS_TOKEN) {
    return {
      ok: false,
      error: "WhatsApp Cloud API credentials not configured in .env.",
    };
  }

  const digits = params.toPhone.replace(/\D/g, "");
  if (!digits) {
    return { ok: false, error: "Invalid recipient phone number." };
  }

  try {
    const url = `https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: digits,
        type: "text",
        text: { body: params.bodyText },
      }),
      cache: "no-store",
    });

    const data = (await res.json()) as {
      messages?: { id?: string }[];
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        ok: false,
        error: data.error?.message ?? `WhatsApp API error (${res.status})`,
      };
    }

    return { ok: true, providerId: data.messages?.[0]?.id };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to reach WhatsApp API.",
    };
  }
}

export function isWhatsAppGatewayConfigured(): boolean {
  const env = getEnv();
  return Boolean(
    env.WHATSAPP_GATEWAY_BASE_URL.trim() && env.WHATSAPP_GATEWAY_TOKEN.trim()
  );
}

/**
 * Sends a WhatsApp template message via external WhatsApp Cloud platform
 * (`POST {{base_url}}/api/send/template`).
 */
export async function sendWhatsAppTemplateViaGateway(params: {
  toPhone: string;
  templateName: string;
  languageCode?: string;
  bodyParams?: string[];
  headerImageUrl?: string | null;
  urlButtonParams?: string[];
}): Promise<WhatsAppSendResult> {
  const env = getEnv();
  if (!isWhatsAppGatewayConfigured()) {
    return {
      ok: false,
      error:
        "WHATSAPP_GATEWAY_BASE_URL / WHATSAPP_GATEWAY_TOKEN not configured.",
    };
  }

  const baseUrl = env.WHATSAPP_GATEWAY_BASE_URL.trim().replace(/\/+$/, "");
  const digits = params.toPhone.replace(/\D/g, "");
  if (!digits) {
    return { ok: false, error: "Invalid recipient phone number." };
  }
  const phone = `+${digits}`;

  const components: Array<Record<string, unknown>> = [];
  if (params.headerImageUrl) {
    components.push({
      type: "header",
      parameters: [
        {
          type: "image",
          image: { link: params.headerImageUrl },
        },
      ],
    });
  }
  if (params.bodyParams && params.bodyParams.length > 0) {
    components.push({
      type: "body",
      parameters: params.bodyParams.map((text) => ({
        type: "text",
        text,
      })),
    });
  }
  if (params.urlButtonParams && params.urlButtonParams.length > 0) {
    params.urlButtonParams.forEach((text, index) => {
      components.push({
        type: "button",
        sub_type: "url",
        index: String(index),
        parameters: [{ type: "text", text }],
      });
    });
  }

  try {
    const res = await fetch(`${baseUrl}/api/send/template`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_GATEWAY_TOKEN.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone,
        template: {
          name: params.templateName,
          language: { code: params.languageCode || "en" },
          ...(components.length > 0 ? { components } : {}),
        },
      }),
      cache: "no-store",
    });

    const raw = await res.text();
    let data: Record<string, unknown> = {};
    if (raw) {
      try {
        data = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        data = {};
      }
    }

    if (!res.ok) {
      const msg =
        (typeof data.message === "string" && data.message) ||
        (typeof data.error === "string" && data.error) ||
        `WhatsApp Gateway error (${res.status})`;
      return { ok: false, error: msg };
    }

    const nestedData =
      typeof data.data === "object" && data.data !== null
        ? (data.data as Record<string, unknown>)
        : null;
    if (data.success === false || nestedData?.success === false) {
      const msg =
        (typeof data.message === "string" && data.message) ||
        (typeof nestedData?.message === "string" && nestedData.message) ||
        "WhatsApp Gateway rejected the template message.";
      return { ok: false, error: msg };
    }

    const providerId =
      typeof data.id === "string"
        ? data.id
        : typeof data.messageId === "string"
          ? data.messageId
          : undefined;
    return { ok: true, providerId };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to reach WhatsApp Gateway.",
    };
  }
}

/**
 * Sends a WhatsApp media message (image, document, video, audio) via external
 * WhatsApp Cloud platform (`POST {{base_url}}/api/send/media`).
 */
export async function sendWhatsAppMediaViaGateway(params: {
  toPhone: string;
  mediaType: "image" | "document" | "video" | "audio";
  mediaUrl: string;
  caption?: string;
  fileName?: string;
}): Promise<WhatsAppSendResult> {
  const env = getEnv();
  if (!isWhatsAppGatewayConfigured()) {
    return {
      ok: false,
      error:
        "WHATSAPP_GATEWAY_BASE_URL / WHATSAPP_GATEWAY_TOKEN not configured.",
    };
  }

  const baseUrl = env.WHATSAPP_GATEWAY_BASE_URL.trim().replace(/\/+$/, "");
  const digits = params.toPhone.replace(/\D/g, "");
  if (!digits) {
    return { ok: false, error: "Invalid recipient phone number." };
  }

  try {
    const res = await fetch(`${baseUrl}/api/send/media`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_GATEWAY_TOKEN.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone: `+${digits}`,
        media_type: params.mediaType,
        media_url: params.mediaUrl,
        ...(params.caption ? { caption: params.caption } : {}),
        ...(params.fileName ? { file_name: params.fileName } : {}),
      }),
      cache: "no-store",
    });

    const raw = await res.text();
    let data: Record<string, unknown> = {};
    if (raw) {
      try {
        data = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        data = {};
      }
    }

    if (!res.ok) {
      const msg =
        (typeof data.message === "string" && data.message) ||
        (typeof data.error === "string" && data.error) ||
        `WhatsApp Gateway media error (${res.status})`;
      return { ok: false, error: msg };
    }

    const nestedData =
      typeof data.data === "object" && data.data !== null
        ? (data.data as Record<string, unknown>)
        : null;
    if (data.success === false || nestedData?.success === false) {
      const msg =
        (typeof data.message === "string" && data.message) ||
        (typeof nestedData?.message === "string" && nestedData.message) ||
        "WhatsApp Gateway rejected the media message.";
      return { ok: false, error: msg };
    }

    const providerId =
      typeof data.id === "string"
        ? data.id
        : typeof data.messageId === "string"
          ? data.messageId
          : undefined;
    return { ok: true, providerId };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to reach WhatsApp Gateway.",
    };
  }
}

export interface MetaTemplateSubmitResult {
  ok: boolean;
  metaTemplateId?: string;
  status?: string;
  error?: string;
}

const SAMPLE_VAR_VALUES: Record<string, string> = {
  name: "Mariam Al Maktoum",
  orderNumber: "CC-2026-0001",
  total: "AED 450.00",
  courier: "Aramex",
  tracking: "ARX123456789",
  amount: "AED 450.00",
};

/**
 * Submits a WhatsApp template to Meta WhatsApp Business API for approval.
 * Converts {{named}} variables into positional {{1}}, {{2}} as required by Meta.
 */
export async function submitWhatsAppTemplateToMeta(params: {
  key: string;
  language: string;
  bodyText: string;
}): Promise<MetaTemplateSubmitResult> {
  const env = getEnv();
  if (!env.WHATSAPP_BUSINESS_ACCOUNT_ID || !env.WHATSAPP_ACCESS_TOKEN) {
    return {
      ok: false,
      error:
        "Add WHATSAPP_BUSINESS_ACCOUNT_ID and WHATSAPP_ACCESS_TOKEN to .env to submit templates to Meta.",
    };
  }

  const examples: string[] = [];
  let idx = 0;
  const metaBodyText = params.bodyText.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (_m, varName: string) => {
      idx += 1;
      examples.push(SAMPLE_VAR_VALUES[varName] ?? "Sample");
      return `{{${idx}}}`;
    }
  );

  const metaName = params.key
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .slice(0, 512);

  const bodyComponent: Record<string, unknown> = {
    type: "BODY",
    text: metaBodyText,
  };
  if (examples.length > 0) {
    bodyComponent.example = { body_text: [examples] };
  }

  try {
    const url = `https://graph.facebook.com/v21.0/${env.WHATSAPP_BUSINESS_ACCOUNT_ID}/message_templates`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: metaName,
        category: "UTILITY",
        language: params.language === "ar" ? "ar" : "en_US",
        components: [bodyComponent],
      }),
      cache: "no-store",
    });

    const data = (await res.json()) as {
      id?: string;
      status?: string;
      error?: { message?: string; error_user_msg?: string };
    };

    if (!res.ok) {
      return {
        ok: false,
        error:
          data.error?.error_user_msg ??
          data.error?.message ??
          `Meta Template API error (${res.status})`,
      };
    }

    return {
      ok: true,
      metaTemplateId: data.id,
      status: data.status ?? "PENDING",
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to reach Meta Template API.",
    };
  }
}
