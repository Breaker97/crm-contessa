import crypto from "crypto";
import { getEnv } from "@/lib/env";

export interface PaymobIntentionResult {
  ok: boolean;
  checkoutUrl?: string;
  intentionId?: string;
  paymobOrderId?: number;
  error?: string;
}

export function isPaymobConfigured(): boolean {
  const env = getEnv();
  return Boolean(
    env.PAYMOB_SECRET_KEY &&
      env.PAYMOB_PUBLIC_KEY &&
      env.PAYMOB_INTEGRATION_IDS
  );
}

function parseIntegrationIds(raw: string): Array<number | string> {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (/^\d+$/.test(s) ? Number(s) : s));
}

/**
 * Creates a Paymob Intention and returns the Unified Checkout payment URL.
 * Docs: https://developers.paymob.com/paymob-docs/developers/intention-apis/create-intention
 */
export async function createPaymobIntention(params: {
  orderNumber: string;
  amountAed: number;
  customer: {
    fullName: string;
    phone: string;
    email?: string | null;
    city?: string | null;
  };
  items: Array<{
    name: string;
    amountAed: number;
    quantity: number;
  }>;
  notificationUrl: string;
  redirectionUrl: string;
}): Promise<PaymobIntentionResult> {
  const env = getEnv();
  if (!isPaymobConfigured()) {
    return {
      ok: false,
      error:
        "Paymob credentials missing. Add PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, and PAYMOB_INTEGRATION_IDS to .env.",
    };
  }

  const baseUrl = env.PAYMOB_BASE_URL.replace(/\/+$/, "");
  const amountCents = Math.round(params.amountAed * 100);
  if (amountCents <= 0) {
    return { ok: false, error: "Payment amount must be greater than 0 AED." };
  }

  const nameParts = params.customer.fullName.trim().split(/\s+/);
  const firstName = nameParts[0] || "Customer";
  const lastName = nameParts.slice(1).join(" ") || "Contessa";

  const paymentMethods = parseIntegrationIds(env.PAYMOB_INTEGRATION_IDS);

  const rawItems = params.items
    .map((it) => ({
      name: it.name.slice(0, 100),
      amount: Math.max(0, Math.round(it.amountAed * 100)),
      quantity: Math.max(1, Math.round(it.quantity)),
    }))
    .filter((it) => it.amount > 0);

  const itemsSum = rawItems.reduce(
    (sum, it) => sum + it.amount * it.quantity,
    0
  );

  // Paymob Intention API requires sum(item.amount * item.quantity) === amount.
  const paymobItems =
    rawItems.length > 0 && itemsSum === amountCents
      ? rawItems
      : rawItems.length > 0 && itemsSum < amountCents
        ? [
            ...rawItems,
            {
              name: "UAE VAT (5%) & Shipping",
              amount: amountCents - itemsSum,
              quantity: 1,
            },
          ]
        : [
            {
              name: `Contessa Collection Order ${params.orderNumber}`.slice(
                0,
                100
              ),
              amount: amountCents,
              quantity: 1,
            },
          ];

  try {
    const res = await fetch(`${baseUrl}/v1/intention/`, {
      method: "POST",
      headers: {
        Authorization: `Token ${env.PAYMOB_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountCents,
        currency: "AED",
        payment_methods: paymentMethods,
        items: paymobItems,
        billing_data: {
          first_name: firstName,
          last_name: lastName,
          phone_number: params.customer.phone,
          email: params.customer.email || "orders@contessacollection.com",
          city: params.customer.city || "Dubai",
          country: "ARE",
          state: params.customer.city || "Dubai",
          street: "UAE",
          building: "NA",
          floor: "NA",
          apartment: "NA",
        },
        extras: {
          merchant_order_id: params.orderNumber,
        },
        special_reference: `${params.orderNumber}-${Date.now()}`,
        notification_url: params.notificationUrl,
        redirection_url: params.redirectionUrl,
      }),
      cache: "no-store",
    });

    const data = (await res.json()) as {
      id?: string;
      intention_order_id?: number;
      client_secret?: string;
      detail?: string;
      message?: string;
      [key: string]: unknown;
    };

    if (!res.ok || !data.client_secret) {
      let fieldError: string | undefined;
      for (const [k, v] of Object.entries(data)) {
        if (k === "detail" || k === "message") continue;
        if (Array.isArray(v) && typeof v[0] === "string") {
          fieldError = `${k}: ${v[0]}`;
          break;
        }
        if (typeof v === "string") {
          fieldError = `${k}: ${v}`;
          break;
        }
      }
      return {
        ok: false,
        error:
          data.detail ??
          data.message ??
          fieldError ??
          `Paymob Intention API error (${res.status})`,
      };
    }

    const checkoutUrl = `${baseUrl}/unifiedcheckout/?publicKey=${encodeURIComponent(
      env.PAYMOB_PUBLIC_KEY
    )}&clientSecret=${encodeURIComponent(data.client_secret)}`;

    return {
      ok: true,
      checkoutUrl,
      intentionId: data.id,
      paymobOrderId: data.intention_order_id,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Unable to reach Paymob Intention API.",
    };
  }
}

function rawFieldToString(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "boolean") return val ? "true" : "false";
  return String(val);
}

/**
 * Verifies Paymob's Transaction Processed Callback HMAC-SHA512 signature
 * using the exact documented 20-field concatenation order.
 */
export function verifyPaymobHmac(
  obj: Record<string, unknown> | undefined,
  receivedHmac: string | null
): boolean {
  const env = getEnv();
  if (!env.PAYMOB_HMAC_SECRET || !obj || !receivedHmac) {
    return false;
  }

  const order = (obj.order ?? {}) as Record<string, unknown>;
  const sourceData = (obj.source_data ?? {}) as Record<string, unknown>;

  const concatenated = [
    rawFieldToString(obj.amount_cents),
    rawFieldToString(obj.created_at),
    rawFieldToString(obj.currency),
    rawFieldToString(obj.error_occured),
    rawFieldToString(obj.has_parent_transaction),
    rawFieldToString(obj.id),
    rawFieldToString(obj.integration_id),
    rawFieldToString(obj.is_3d_secure),
    rawFieldToString(obj.is_auth),
    rawFieldToString(obj.is_capture),
    rawFieldToString(obj.is_refunded),
    rawFieldToString(obj.is_standalone_payment),
    rawFieldToString(obj.is_voided),
    rawFieldToString(order.id),
    rawFieldToString(obj.owner),
    rawFieldToString(obj.pending),
    rawFieldToString(sourceData.pan),
    rawFieldToString(sourceData.sub_type),
    rawFieldToString(sourceData.type),
    rawFieldToString(obj.success),
  ].join("");

  const expectedHex = crypto
    .createHmac("sha512", env.PAYMOB_HMAC_SECRET)
    .update(concatenated)
    .digest("hex")
    .toLowerCase();

  const receivedClean = receivedHmac.trim().toLowerCase();
  if (expectedHex.length !== receivedClean.length) {
    return false;
  }

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedHex, "utf8"),
      Buffer.from(receivedClean, "utf8")
    );
  } catch {
    return false;
  }
}
