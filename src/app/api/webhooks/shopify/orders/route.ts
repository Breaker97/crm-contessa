import { NextResponse, type NextRequest } from "next/server";
import {
  verifyShopifyWebhookHmac,
  type ShopifyRawOrder,
} from "@/lib/integrations/shopify-orders";
import { handleShopifyOrderWebhook } from "@/lib/services/shopify-order.service";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const hmacHeader = request.headers.get("x-shopify-hmac-sha256");
  const topic = request.headers.get("x-shopify-topic") ?? "";

  if (!verifyShopifyWebhookHmac(rawBody, hmacHeader)) {
    return NextResponse.json(
      { error: "Invalid Shopify webhook signature." },
      { status: 401 }
    );
  }

  try {
    const payload = JSON.parse(rawBody) as ShopifyRawOrder;
    const result = await handleShopifyOrderWebhook(topic, payload);
    return NextResponse.json({ ok: true, topic, ...result });
  } catch (err) {
    console.error("POST /api/webhooks/shopify/orders error:", err);
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
