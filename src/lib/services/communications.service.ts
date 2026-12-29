import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { sendEmailViaResend } from "@/lib/integrations/resend";
import {
  isWhatsAppGatewayConfigured,
  sendWhatsAppMessage,
  sendWhatsAppTemplateViaGateway,
  submitWhatsAppTemplateToMeta,
} from "@/lib/integrations/whatsapp";
import { enqueueJob, QUEUE_NAMES } from "@/lib/queue/queues";
import { formatAED } from "@/lib/utils";
import type {
  createTemplateSchema,
  sendMessageSchema,
} from "@/lib/validation/communications";
import type { z } from "zod";

const DEFAULT_WHATSAPP_TEMPLATES = [
  {
    key: "order_created",
    name: "Order Confirmation",
    language: "en",
    bodyText:
      "Hello {{name}},\n\nYour order has been successfully placed.\n\nOrder ID: {{orderNumber}}\nItem: {{itemsSummary}}\nOrder Amount: {{total}} AED\n\nThe order is currently being processed and will be delivered within 5–21 business days.\n\nFor any queries, please contact Contessa Collection support.",
  },
  {
    key: "order_tailoring",
    name: "In Tailoring Update",
    language: "en",
    bodyText:
      "Hello {{name}}, your Contessa Collection order {{orderNumber}} is now in tailoring at our Ajman atelier.",
  },
  {
    key: "order_shipped",
    name: "Order Dispatched / Fulfilled",
    language: "en",
    bodyText:
      "Hello {{name}}, your Contessa Collection order {{orderNumber}} has been dispatched via {{courier}} (Tracking: {{tracking}}).",
  },
  {
    key: "order_delivered",
    name: "Order Delivered",
    language: "en",
    bodyText:
      "Hello {{name}}, your Contessa Collection order {{orderNumber}} has been delivered. Thank you for choosing Contessa Collection!",
  },
  {
    key: "payment_received",
    name: "Payment Received",
    language: "en",
    bodyText:
      "Hello {{name}}, we have received your payment of {{amount}} for order {{orderNumber}}. Thank you!",
  },
];

const DEFAULT_EMAIL_TEMPLATES = [
  {
    key: "order_created",
    name: "Order Confirmation Email",
    subject: "Order Confirmed: {{orderNumber}} · Contessa Collection",
    bodyHtml:
      "<p>Dear {{name}},</p><p>Thank you for your order <strong>{{orderNumber}}</strong> with Contessa Collection.</p><p><strong>Order Total:</strong> {{total}}</p><p>We are preparing your pieces and will update you once your order is dispatched.</p><p>Warm regards,<br/>Contessa Collection</p>",
  },
  {
    key: "order_tailoring",
    name: "In Tailoring Email",
    subject: "Your Order {{orderNumber}} Is In Tailoring · Contessa Collection",
    bodyHtml:
      "<p>Dear {{name}},</p><p>Your Contessa Collection order <strong>{{orderNumber}}</strong> is now in tailoring.</p><p>We will notify you as soon as it is ready for dispatch.</p><p>Warm regards,<br/>Contessa Collection</p>",
  },
  {
    key: "order_shipped",
    name: "Order Dispatched Email",
    subject: "Order Dispatched: {{orderNumber}} · Contessa Collection",
    bodyHtml:
      "<p>Dear {{name}},</p><p>Your order <strong>{{orderNumber}}</strong> has been dispatched via <strong>{{courier}}</strong>.</p><p><strong>Tracking Number:</strong> {{tracking}}</p><p>Warm regards,<br/>Contessa Collection</p>",
  },
  {
    key: "order_delivered",
    name: "Order Delivered Email",
    subject: "Order Delivered: {{orderNumber}} · Contessa Collection",
    bodyHtml:
      "<p>Dear {{name}},</p><p>Your order <strong>{{orderNumber}}</strong> has been delivered. Thank you for choosing Contessa Collection!</p><p>Warm regards,<br/>Contessa Collection</p>",
  },
  {
    key: "payment_received",
    name: "Payment Receipt Email",
    subject: "Payment Received for {{orderNumber}} · Contessa Collection",
    bodyHtml:
      "<p>Dear {{name}},</p><p>We have received your payment of <strong>{{amount}}</strong> for order <strong>{{orderNumber}}</strong>.</p><p>Warm regards,<br/>Contessa Collection</p>",
  },
];

let templatesEnsured = false;

export async function ensureDefaultTemplates() {
  if (templatesEnsured) return;
  await Promise.all([
    db.whatsAppTemplate.createMany({
      data: DEFAULT_WHATSAPP_TEMPLATES,
      skipDuplicates: true,
    }),
    db.emailTemplate.createMany({
      data: DEFAULT_EMAIL_TEMPLATES,
      skipDuplicates: true,
    }),
  ]);
  templatesEnsured = true;
}

function renderTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, k: string) =>
    vars[k] !== undefined ? vars[k] : `{{${k}}}`
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildOrderConfirmationEmailHtml(params: {
  appOrigin: string;
  orderNumber: string;
  customerName: string;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  vatAmount: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: string;
  expectedDeliveryDate: Date | null;
  shippingAddress: {
    emirate: string;
    street: string;
    area: string | null;
    building: string | null;
    country: string;
  } | null;
  items: Array<{
    titleSnapshot: string;
    sizeSnapshot: string | null;
    colorSnapshot: string | null;
    quantity: number;
    totalPrice: number;
    imageUrl: string | null;
  }>;
}): string {
  const logoUrl = `${params.appOrigin}/logo/logo.png`;
  const itemRowsHtml = params.items
    .map((it) => {
      const meta = [
        it.sizeSnapshot ? `Size: ${escapeHtml(it.sizeSnapshot)}` : "",
        it.colorSnapshot ? `Colour: ${escapeHtml(it.colorSnapshot)}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const thumb = it.imageUrl
        ? `<img src="${escapeHtml(it.imageUrl)}" alt="${escapeHtml(it.titleSnapshot)}" width="54" height="54" style="display:block;width:54px;height:54px;object-fit:cover;border-radius:8px;border:1px solid #e7e5e4;" />`
        : `<div style="width:54px;height:54px;border-radius:8px;border:1px solid #e7e5e4;background:#faf8f5;text-align:center;line-height:54px;color:#a8a29e;font-size:18px;">&#128087;</div>`;

      return `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid #f0ede8;vertical-align:middle;width:68px;">
            ${thumb}
          </td>
          <td style="padding:12px 8px;border-bottom:1px solid #f0ede8;vertical-align:middle;">
            <div style="font-size:14px;font-weight:600;color:#1c1917;">${escapeHtml(it.titleSnapshot)} &times; ${it.quantity}</div>
            ${meta ? `<div style="font-size:12px;color:#78716c;margin-top:2px;">${meta}</div>` : ""}
          </td>
          <td style="padding:12px 0;border-bottom:1px solid #f0ede8;vertical-align:middle;text-align:right;font-size:14px;font-weight:600;color:#1c1917;white-space:nowrap;">
            ${escapeHtml(formatAED(it.totalPrice))}
          </td>
        </tr>`;
    })
    .join("");

  const addrLines = params.shippingAddress
    ? [
        escapeHtml(params.customerName),
        escapeHtml(
          [
            params.shippingAddress.building,
            params.shippingAddress.street,
            params.shippingAddress.area,
          ]
            .filter(Boolean)
            .join(", ")
        ),
        escapeHtml(params.shippingAddress.emirate),
        escapeHtml(params.shippingAddress.country || "United Arab Emirates"),
      ]
        .filter(Boolean)
        .join("<br/>")
    : `${escapeHtml(params.customerName)}<br/>United Arab Emirates`;

  const paymentLabel =
    params.paymentStatus === "PAID"
      ? "Paid in full"
      : params.paymentStatus === "PARTIALLY_PAID"
        ? `Partially paid (${escapeHtml(formatAED(params.paidAmount))})`
        : "Due on delivery (COD)";

  const deliveryNote = params.expectedDeliveryDate
    ? `<div style="font-size:12px;color:#78716c;margin-top:4px;">Expected delivery: ${escapeHtml(
        params.expectedDeliveryDate.toLocaleDateString("en-GB", {
          timeZone: "Asia/Dubai",
        })
      )}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Order ${escapeHtml(params.orderNumber)} · Contessa Collection</title>
</head>
<body style="margin:0;padding:0;background-color:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf8f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #ece7df;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 18px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <img src="${escapeHtml(logoUrl)}" alt="Contessa Collection" height="44" style="display:block;height:44px;width:auto;" />
                  </td>
                  <td style="vertical-align:middle;text-align:right;font-size:12px;letter-spacing:0.08em;color:#78716c;font-weight:600;">
                    ORDER ${escapeHtml(params.orderNumber)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h1 style="margin:0 0 8px 0;font-size:22px;font-weight:600;color:#1c1917;">Thank you for your purchase, ${escapeHtml(params.customerName)}!</h1>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.55;color:#57534e;">
                We&rsquo;re getting your order ready to be shipped. We will notify you when it has been sent.
              </p>
              <a href="https://contessacollection.com" target="_blank" rel="noreferrer" style="display:inline-block;background-color:#c6972c;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                Visit our store
              </a>
            </td>
          </tr>

          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h2 style="margin:0 0 12px 0;font-size:16px;font-weight:600;color:#1c1917;">Order summary</h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                ${itemRowsHtml}
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;">
                <tr>
                  <td width="40%"></td>
                  <td width="60%">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;color:#57534e;">
                      <tr>
                        <td style="padding:4px 0;">Subtotal</td>
                        <td style="padding:4px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(params.subtotal))}</td>
                      </tr>
                      ${
                        params.discountAmount > 0
                          ? `<tr>
                        <td style="padding:4px 0;">Discount</td>
                        <td style="padding:4px 0;text-align:right;font-weight:600;color:#1c1917;">-${escapeHtml(formatAED(params.discountAmount))}</td>
                      </tr>`
                          : ""
                      }
                      <tr>
                        <td style="padding:4px 0;">Shipping</td>
                        <td style="padding:4px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(params.shippingFee))}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;">Included UAE VAT (5%)</td>
                        <td style="padding:4px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(params.vatAmount))}</td>
                      </tr>
                      <tr>
                        <td style="padding:10px 0 4px 0;border-top:1px solid #e7e5e4;font-size:15px;font-weight:700;color:#1c1917;">Total</td>
                        <td style="padding:10px 0 4px 0;border-top:1px solid #e7e5e4;text-align:right;font-size:18px;font-weight:700;color:#1c1917;">${escapeHtml(formatAED(params.totalAmount))}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;color:#15803d;font-weight:600;">Total paid today</td>
                        <td style="padding:4px 0;text-align:right;color:#15803d;font-weight:600;">${escapeHtml(formatAED(params.paidAmount))}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;font-weight:600;color:#1c1917;">Total due on receipt</td>
                        <td style="padding:4px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(params.pendingAmount))}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:8px 32px 28px 32px;border-top:1px solid #f0ede8;">
              <h2 style="margin:18px 0 14px 0;font-size:16px;font-weight:600;color:#1c1917;">Customer information</h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="50%" style="vertical-align:top;padding-right:12px;">
                    <div style="font-size:13px;font-weight:600;color:#1c1917;margin-bottom:4px;">Shipping address</div>
                    <div style="font-size:13px;line-height:1.55;color:#57534e;">${addrLines}</div>
                  </td>
                  <td width="50%" style="vertical-align:top;padding-left:12px;">
                    <div style="font-size:13px;font-weight:600;color:#1c1917;margin-bottom:4px;">Billing address</div>
                    <div style="font-size:13px;line-height:1.55;color:#57534e;">${addrLines}</div>
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding-top:18px;">
                    <div style="font-size:13px;font-weight:600;color:#1c1917;margin-bottom:4px;">Payment</div>
                    <div style="font-size:13px;color:#57534e;">${paymentLabel}</div>
                    ${deliveryNote}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:18px 32px;background-color:#faf8f5;border-top:1px solid #ece7df;font-size:12px;line-height:1.5;color:#78716c;">
              If you have any questions, reply to this email or contact us at
              <a href="mailto:help@contessacollection.com" style="color:#c6972c;text-decoration:none;font-weight:600;">help@contessacollection.com</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function listCommunicationsData(search?: string) {
  await ensureDefaultTemplates();
  const q = search?.trim() ?? "";

  const [
    whatsAppMessages,
    emailLogs,
    whatsAppTemplates,
    emailTemplates,
    customers,
  ] = await Promise.all([
    db.whatsAppMessage.findMany({
      where: q
        ? {
            OR: [
              { toPhone: { contains: q, mode: "insensitive" } },
              { bodyText: { contains: q, mode: "insensitive" } },
              {
                customer: {
                  fullName: { contains: q, mode: "insensitive" },
                },
              },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        customer: { select: { id: true, fullName: true } },
      },
    }),
    db.emailLog.findMany({
      where: q
        ? {
            OR: [
              { toEmail: { contains: q, mode: "insensitive" } },
              { subject: { contains: q, mode: "insensitive" } },
              {
                customer: {
                  fullName: { contains: q, mode: "insensitive" },
                },
              },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        customer: { select: { id: true, fullName: true } },
      },
    }),
    db.whatsAppTemplate.findMany({ orderBy: { createdAt: "desc" } }),
    db.emailTemplate.findMany({ orderBy: { createdAt: "desc" } }),
    db.customer.findMany({
      orderBy: { fullName: "asc" },
      take: 200,
      select: {
        id: true,
        fullName: true,
        phone: true,
        whatsapp: true,
        email: true,
      },
    }),
  ]);

  return {
    whatsAppMessages: whatsAppMessages.map((m) => ({
      id: m.id,
      customerId: m.customer?.id ?? null,
      customerName: m.customer?.fullName ?? "Customer",
      toPhone: m.toPhone,
      bodyText: m.bodyText,
      status: m.status,
      createdAt: m.createdAt.toISOString(),
    })),
    emailLogs: emailLogs.map((e) => ({
      id: e.id,
      customerId: e.customer?.id ?? null,
      customerName: e.customer?.fullName ?? "Customer",
      toEmail: e.toEmail,
      subject: e.subject,
      status: e.status,
      createdAt: e.createdAt.toISOString(),
    })),
    whatsAppTemplates,
    emailTemplates,
    customers,
    summary: {
      totalWhatsApp: whatsAppMessages.length,
      totalEmails: emailLogs.length,
      totalTemplates: whatsAppTemplates.length + emailTemplates.length,
    },
  };
}

export async function createCommunicationTemplate(
  input: z.infer<typeof createTemplateSchema>
) {
  if (input.channel === "whatsapp") {
    return db.whatsAppTemplate.create({
      data: {
        key: input.key,
        name: input.name,
        language: input.language,
        bodyText: input.bodyText,
      },
    });
  }

  return db.emailTemplate.create({
    data: {
      key: input.key,
      name: input.name,
      subject: input.subject,
      bodyHtml: input.bodyHtml,
    },
  });
}

export async function sendCustomerMessage(
  input: z.infer<typeof sendMessageSchema>
) {
  const customer = await db.customer.findUnique({
    where: { id: input.customerId },
  });
  if (!customer) {
    throw new Error("Customer not found.");
  }

  if (input.channel === "whatsapp") {
    const toPhone = customer.whatsapp || customer.phone;
    const msg = await db.$transaction(async (tx) => {
      const created = await tx.whatsAppMessage.create({
        data: {
          customerId: customer.id,
          templateId: input.templateId || null,
          toPhone,
          bodyText: input.body,
          status: "QUEUED",
        },
      });

      const event = await tx.notificationEvent.create({
        data: {
          eventType: "communication.whatsapp_manual",
          entityId: created.id,
          payload: { customerId: customer.id, toPhone },
        },
      });

      await tx.notificationJob.create({
        data: {
          eventId: event.id,
          channel: "whatsapp",
          status: "QUEUED",
        },
      });

      return created;
    });

    const env = getEnv();
  const appOrigin = (
    env.APP_URL && !env.APP_URL.includes("localhost")
      ? env.APP_URL
      : "https://crm.contessacollection.com"
  ).replace(/\/+$/, "");

  const toAbsoluteImageUrl = (url: string | null) => {
    if (!url) return null;
    if (url.startsWith("/")) return `${appOrigin}${url}`;
    return url;
  };
    let finalRecord = msg;

    if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) {
      const waRes = await sendWhatsAppMessage({
        toPhone,
        bodyText: input.body,
      });
      finalRecord = await db.whatsAppMessage.update({
        where: { id: msg.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    } else {
      enqueueJob(QUEUE_NAMES.CUSTOMER_NOTIFICATIONS, "send-whatsapp", {
        customerId: customer.id,
        channel: "whatsapp",
        templateKey: input.templateId ?? "manual",
        variables: { body: input.body },
      }).catch(() => {});
    }

    const cleanDigits = toPhone.replace(/\D/g, "");
    const waMeUrl = `https://wa.me/${cleanDigits}?text=${encodeURIComponent(
      input.body
    )}`;

    return { record: finalRecord, waMeUrl };
  }

  if (!customer.email) {
    throw new Error("This customer does not have an email address.");
  }

  const env = getEnv();
  const appOrigin = (
    env.APP_URL && !env.APP_URL.includes("localhost")
      ? env.APP_URL
      : "https://crm.contessacollection.com"
  ).replace(/\/+$/, "");

  const toAbsoluteImageUrl = (url: string | null) => {
    if (!url) return null;
    if (url.startsWith("/")) return `${appOrigin}${url}`;
    return url;
  };
  const emailSubject =
    input.subject.trim() || "Message from Contessa Collection";

  const email = await db.$transaction(async (tx) => {
    const created = await tx.emailLog.create({
      data: {
        customerId: customer.id,
        templateId: input.templateId || null,
        toEmail: customer.email!,
        subject: emailSubject,
        status: "QUEUED",
      },
    });

    const event = await tx.notificationEvent.create({
      data: {
        eventType: "communication.email_manual",
        entityId: created.id,
        payload: { customerId: customer.id, toEmail: customer.email },
      },
    });

    await tx.notificationJob.create({
      data: {
        eventId: event.id,
        channel: "email",
        status: "QUEUED",
      },
    });

    return created;
  });

  if (env.EMAIL_API_KEY && env.EMAIL_FROM_ADDRESS) {
    const htmlBody = input.body.includes("<")
      ? input.body
      : `<div style="font-family:sans-serif;line-height:1.6">${input.body.replace(/\n/g, "<br/>")}</div>`;

    const sendRes = await sendEmailViaResend({
      to: customer.email,
      subject: emailSubject,
      html: htmlBody,
    });

    const updated = await db.emailLog.update({
      where: { id: email.id },
      data: sendRes.ok
        ? {
            status: "SENT",
            providerId: sendRes.providerId ?? null,
            sentAt: new Date(),
          }
        : {
            status: "FAILED",
            error: sendRes.error ?? "Resend delivery failed",
          },
    });

    if (!sendRes.ok) {
      throw new Error(sendRes.error ?? "Resend failed to send email.");
    }

    return { record: updated, waMeUrl: null };
  }

  enqueueJob(QUEUE_NAMES.CUSTOMER_NOTIFICATIONS, "send-email", {
    customerId: customer.id,
    channel: "email",
    templateKey: input.templateId ?? "manual",
    variables: { subject: email.subject, body: input.body },
  }).catch(() => {});

  return { record: email, waMeUrl: null };
}

export async function submitWhatsAppTemplateById(templateId: string) {
  const tpl = await db.whatsAppTemplate.findUnique({
    where: { id: templateId },
  });
  if (!tpl) {
    throw new Error("WhatsApp template not found.");
  }

  return submitWhatsAppTemplateToMeta({
    key: tpl.key,
    language: tpl.language,
    bodyText: tpl.bodyText,
  });
}

/**
 * Automatically sends WhatsApp + Email order confirmation to the customer
 * right after an order is created in the CRM.
 */
export async function dispatchOrderCreatedNotifications(order: {
  id: string;
  orderNumber: string;
  totalAmount: unknown;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    whatsapp: string | null;
    email: string | null;
  };
}) {
  await ensureDefaultTemplates();

  const [waTpl, emailTpl, orderItems] = await Promise.all([
    db.whatsAppTemplate.findUnique({ where: { key: "order_created" } }),
    db.emailTemplate.findUnique({ where: { key: "order_created" } }),
    db.orderItem.findMany({
      where: { orderId: order.id },
      select: { titleSnapshot: true, quantity: true },
    }),
  ]);

  const itemsSummary =
    orderItems.length > 0
      ? orderItems
          .map((it) =>
            it.quantity > 1
              ? `${it.titleSnapshot} ×${it.quantity}`
              : it.titleSnapshot
          )
          .join(", ")
      : "Custom Abaya / Dress";

  const firstName =
    order.customer.fullName.trim().split(/\s+/)[0] || order.customer.fullName;

  const vars: Record<string, string> = {
    name: firstName,
    orderNumber: order.orderNumber,
    itemsSummary,
    total: formatAED(Number(order.totalAmount)),
  };

  const env = getEnv();
  const appOrigin = (
    env.APP_URL && !env.APP_URL.includes("localhost")
      ? env.APP_URL
      : "https://crm.contessacollection.com"
  ).replace(/\/+$/, "");

  const toAbsoluteImageUrl = (url: string | null) => {
    if (!url) return null;
    if (url.startsWith("/")) return `${appOrigin}${url}`;
    return url;
  };
  const toPhone = order.customer.whatsapp || order.customer.phone;

  // 1. WhatsApp Order Confirmation
  if (toPhone && (waTpl || isWhatsAppGatewayConfigured())) {
    const waTotalPlain = Number(order.totalAmount).toFixed(2);
    const bodyText = waTpl
      ? renderTemplate(waTpl.bodyText, { ...vars, total: waTotalPlain }).replace(
          /AED\s+AED/gi,
          "AED"
        )
      : `Hello ${vars.name},\n\nYour order has been successfully placed.\n\nOrder ID: ${vars.orderNumber}\nItem: ${vars.itemsSummary}\nOrder Amount: ${waTotalPlain} AED\n\nThe order is currently being processed and will be delivered within 5–21 business days.\n\nFor any queries, please contact Contessa Collection support.`;
    const waRecord = await db.whatsAppMessage.create({
      data: {
        customerId: order.customer.id,
        templateId: waTpl?.id ?? null,
        toPhone,
        bodyText,
        status: "QUEUED",
      },
    });

    if (isWhatsAppGatewayConfigured()) {
      const waRes = await sendWhatsAppTemplateViaGateway({
        toPhone,
        templateName: env.WHATSAPP_ORDER_CREATED_TEMPLATE_NAME || waTpl?.key || "order_created",
        languageCode: waTpl?.language || "en",
        bodyParams: [
          vars.name,
          vars.orderNumber,
          vars.itemsSummary,
          waTotalPlain,
        ],
      });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    } else if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) {
      const waRes = await sendWhatsAppMessage({ toPhone, bodyText });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    }
  }

  // 2. Email Order Confirmation (Resend)
  if (order.customer.email && emailTpl) {
    const subject = renderTemplate(emailTpl.subject, vars);
    const fullOrder = await db.order.findUnique({
      where: { id: order.id },
      include: {
        shippingAddress: true,
        payments: { where: { status: "PAID" }, select: { amount: true } },
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            product: {
              select: {
                images: {
                  orderBy: { position: "asc" },
                  select: { url: true, altText: true },
                },
              },
            },
          },
        },
      },
    });

    const html = fullOrder
      ? (() => {
          const paidAmount = Number(
            fullOrder.payments
              .reduce((sum, p) => sum + Number(p.amount), 0)
              .toFixed(2)
          );
          const totalAmountNum = Number(fullOrder.totalAmount);
          const pendingAmount = Math.max(
            0,
            Number((totalAmountNum - paidAmount).toFixed(2))
          );

          return buildOrderConfirmationEmailHtml({
            appOrigin,
            orderNumber: fullOrder.orderNumber,
            customerName: firstName,
            subtotal: Number(fullOrder.subtotal),
            discountAmount: Number(fullOrder.discountAmount),
            shippingFee: Number(fullOrder.shippingFee),
            vatAmount: Number(fullOrder.vatAmount),
            totalAmount: totalAmountNum,
            paidAmount,
            pendingAmount,
            paymentStatus: fullOrder.paymentStatus,
            expectedDeliveryDate: fullOrder.expectedDeliveryDate,
            shippingAddress: fullOrder.shippingAddress,
            items: fullOrder.items.map((it) => {
              const images = it.product?.images ?? [];
              const colorLower = it.colorSnapshot?.trim().toLowerCase() ?? "";
              const rawImageUrl =
                (colorLower
                  ? images.find((img) =>
                      img.altText?.toLowerCase().includes(colorLower)
                    )?.url
                  : null) ??
                images[0]?.url ??
                null;
              return {
                titleSnapshot: it.titleSnapshot,
                sizeSnapshot: it.sizeSnapshot,
                colorSnapshot: it.colorSnapshot,
                quantity: it.quantity,
                totalPrice: Number(it.totalPrice),
                imageUrl: toAbsoluteImageUrl(rawImageUrl),
              };
            }),
          });
        })()
      : renderTemplate(emailTpl.bodyHtml, vars);

    const emailRecord = await db.emailLog.create({
      data: {
        customerId: order.customer.id,
        templateId: emailTpl.id,
        toEmail: order.customer.email,
        subject,
        status: "QUEUED",
      },
    });

    if (env.EMAIL_API_KEY && env.EMAIL_FROM_ADDRESS) {
      const emailRes = await sendEmailViaResend({
        to: order.customer.email,
        subject,
        html,
      });
      await db.emailLog.update({
        where: { id: emailRecord.id },
        data: emailRes.ok
          ? {
              status: "SENT",
              providerId: emailRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: emailRes.error ?? "Resend delivery failed",
            },
      });
    }
  }
}

export async function dispatchOrderFulfilledNotifications(params: {
  orderId: string;
  courierName: string;
  trackingNumber?: string | null;
}) {
  await ensureDefaultTemplates();

  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: {
      customer: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          whatsapp: true,
          email: true,
        },
      },
      shippingAddress: true,
      payments: { where: { status: "PAID" }, select: { amount: true } },
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          product: {
            select: {
              images: {
                orderBy: { position: "asc" },
                select: { url: true, altText: true },
              },
            },
          },
        },
      },
    },
  });

  if (!order) return;

  const firstName =
    order.customer.fullName.trim().split(/\s+/)[0] || order.customer.fullName;
  const tracking = params.trackingNumber?.trim() || "Assigned by courier";
  const itemsSummary =
    order.items
      .map((it) =>
        it.quantity > 1 ? `${it.titleSnapshot} x${it.quantity}` : it.titleSnapshot
      )
      .join(", ") || "Order items";
  const vars: Record<string, string> = {
    name: firstName,
    orderNumber: order.orderNumber,
    items: itemsSummary,
    courier: params.courierName,
    tracking,
  };

  const [waTpl, emailTpl] = await Promise.all([
    db.whatsAppTemplate.findUnique({ where: { key: "order_shipped" } }),
    db.emailTemplate.findUnique({ where: { key: "order_shipped" } }),
  ]);

  const env = getEnv();
  const appOrigin = (
    env.APP_URL && !env.APP_URL.includes("localhost")
      ? env.APP_URL
      : "https://crm.contessacollection.com"
  ).replace(/\/+$/, "");

  const toAbsoluteImageUrl = (url: string | null) => {
    if (!url) return null;
    if (url.startsWith("/")) return `${appOrigin}${url}`;
    return url;
  };
  const toPhone = order.customer.whatsapp || order.customer.phone;

  // 1. WhatsApp "Order on the way" notification via Meta Cloud API or External Gateway
  if (toPhone && (waTpl || isWhatsAppGatewayConfigured())) {
    const bodyText = `Hello ${vars.name}! 🌟\n\nGood news! Your order from Contessa Collection has been shipped! 🚚✨\n\n🛍️ Order Details:\nOrder ID: ${vars.orderNumber}\nItem(s): ${vars.items}\nTracking Number: ${vars.tracking}\n\nYour package is now on its way and will arrive within 2–4 business days. 📦\n\nWe’re excited for you to receive your order! 💖\nThank you for shopping with Contessa Collection — we truly appreciate you!`;
    const waRecord = await db.whatsAppMessage.create({
      data: {
        customerId: order.customer.id,
        templateId: waTpl?.id ?? null,
        toPhone,
        bodyText,
        status: "QUEUED",
      },
    });

    if (isWhatsAppGatewayConfigured()) {
      const templateName =
        env.WHATSAPP_ORDER_FULFILLED_TEMPLATE_NAME?.trim() ||
        waTpl?.key ||
        "order_fulfilled";
      const waRes = await sendWhatsAppTemplateViaGateway({
        toPhone,
        templateName,
        languageCode: waTpl?.language || "en",
        bodyParams: [vars.name, vars.orderNumber, vars.items, vars.tracking],
      });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    } else if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) {
      const waRes = await sendWhatsAppMessage({ toPhone, bodyText });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    }
  }

  // 2. Email "Order on the way" notification via Resend
  if (order.customer.email && emailTpl) {
    const subject = renderTemplate(emailTpl.subject, vars);
    const appOrigin = (
      env.APP_URL && !env.APP_URL.includes("localhost")
        ? env.APP_URL
        : "https://crm.contessacollection.com"
    ).replace(/\/+$/, "");
    const logoUrl = `${appOrigin}/logo/logo.png`;
    const paidAmount = Number(
      order.payments
        .reduce((sum, p) => sum + Number(p.amount), 0)
        .toFixed(2)
    );
    const totalAmountNum = Number(order.totalAmount);
    const pendingAmount = Math.max(
      0,
      Number((totalAmountNum - paidAmount).toFixed(2))
    );
    const paymentLabel =
      order.paymentStatus === "PAID"
        ? "Paid in full"
        : order.paymentStatus === "PARTIALLY_PAID"
          ? `Partially paid (${escapeHtml(formatAED(paidAmount))})`
          : "Due on delivery (COD)";

    const itemsHtml = order.items
      .map((it) => {
        const images = it.product?.images ?? [];
        const colorLower = it.colorSnapshot?.trim().toLowerCase() ?? "";
        const rawUrl =
          (colorLower
            ? images.find((img) =>
                img.altText?.toLowerCase().includes(colorLower)
              )?.url
            : null) ??
          images[0]?.url ??
          null;
        const imageUrl =
          rawUrl && rawUrl.startsWith("/") ? `${appOrigin}${rawUrl}` : rawUrl;
        const thumb = imageUrl
          ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(it.titleSnapshot)}" width="48" height="48" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:8px;border:1px solid #e7e5e4;" />`
          : `<div style="width:48px;height:48px;border-radius:8px;border:1px solid #e7e5e4;background:#faf8f5;text-align:center;line-height:48px;color:#a8a29e;">&#128087;</div>`;
        return `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #f0ede8;width:60px;">${thumb}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #f0ede8;font-size:14px;color:#1c1917;">
              <strong>${escapeHtml(it.titleSnapshot)}</strong> &times; ${it.quantity}
            </td>
            <td style="padding:10px 0;border-bottom:1px solid #f0ede8;text-align:right;font-size:14px;font-weight:600;color:#1c1917;white-space:nowrap;">
              ${escapeHtml(formatAED(Number(it.totalPrice)))}
            </td>
          </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf8f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #ece7df;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 18px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td><img src="${escapeHtml(logoUrl)}" alt="Contessa Collection" height="44" style="display:block;height:44px;width:auto;" /></td>
                  <td style="text-align:right;font-size:12px;letter-spacing:0.08em;color:#78716c;font-weight:600;">ORDER ${escapeHtml(order.orderNumber)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h1 style="margin:0 0 8px 0;font-size:22px;font-weight:600;color:#1c1917;">Your order is on the way!</h1>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.55;color:#57534e;">
                Dear ${escapeHtml(firstName)}, your Contessa Collection order has been dispatched and is on its way to you.
              </p>
              <div style="background-color:#faf8f5;border:1px solid #ece7df;border-radius:10px;padding:14px 16px;font-size:13px;color:#1c1917;margin-bottom:20px;">
                <div><strong>Courier:</strong> ${escapeHtml(params.courierName)}</div>
                <div style="margin-top:4px;"><strong>Tracking Number:</strong> ${escapeHtml(tracking)}</div>
              </div>
              <a href="https://contessacollection.com" target="_blank" rel="noreferrer" style="display:inline-block;background-color:#c6972c;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                Visit our store
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h2 style="margin:0 0 10px 0;font-size:15px;font-weight:600;color:#1c1917;">Items &amp; Payment Summary</h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${itemsHtml}</table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;">
                <tr>
                  <td width="45%"></td>
                  <td width="55%">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;color:#57534e;">
                      <tr>
                        <td style="padding:3px 0;">Order Total</td>
                        <td style="padding:3px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(totalAmountNum))}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;color:#15803d;font-weight:600;">Total Paid</td>
                        <td style="padding:3px 0;text-align:right;color:#15803d;font-weight:600;">${escapeHtml(formatAED(paidAmount))}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;font-weight:600;color:#1c1917;">Balance Due</td>
                        <td style="padding:3px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(pendingAmount))}</td>
                      </tr>
                      <tr>
                        <td colspan="2" style="padding-top:6px;font-size:12px;color:#78716c;">Payment: ${paymentLabel}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#faf8f5;border-top:1px solid #ece7df;font-size:12px;color:#78716c;">
              If you have any questions, reply to this email or contact us at
              <a href="mailto:help@contessacollection.com" style="color:#c6972c;text-decoration:none;font-weight:600;">help@contessacollection.com</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const emailRecord = await db.emailLog.create({
      data: {
        customerId: order.customer.id,
        templateId: emailTpl.id,
        toEmail: order.customer.email,
        subject,
        status: "QUEUED",
      },
    });

    if (env.EMAIL_API_KEY && env.EMAIL_FROM_ADDRESS) {
      const emailRes = await sendEmailViaResend({
        to: order.customer.email,
        subject,
        html,
      });
      await db.emailLog.update({
        where: { id: emailRecord.id },
        data: emailRes.ok
          ? {
              status: "SENT",
              providerId: emailRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: emailRes.error ?? "Resend delivery failed",
            },
      });
    }
  }
}

export async function dispatchOrderCancelledNotifications(params: {
  orderId: string;
  reason?: string | null;
}) {
  await ensureDefaultTemplates();

  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: {
      customer: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          whatsapp: true,
          email: true,
        },
      },
      items: {
        orderBy: { createdAt: "asc" },
        select: { titleSnapshot: true, quantity: true, totalPrice: true },
      },
    },
  });

  if (!order) return;

  const firstName =
    order.customer.fullName.trim().split(/\s+/)[0] || order.customer.fullName;
  const CUSTOMER_SAFE_CANCEL_REASONS = [
    "Customer requested",
    "Duplicate order",
    "Out of stock",
    "Payment not received",
    "Customer unreachable",
    "Wrong size / item",
  ];
  const rawReason = params.reason?.trim() ?? "";
  const matchedPreset = CUSTOMER_SAFE_CANCEL_REASONS.find(
    (preset) => rawReason === preset || rawReason.startsWith(`${preset} — `)
  );
  const customerVisibleReason = matchedPreset ?? null;
  const itemsSummary =
    order.items
      .map((it) =>
        it.quantity > 1 ? `${it.titleSnapshot} x${it.quantity}` : it.titleSnapshot
      )
      .join(", ") || "Order items";
  const totalAmountNum = Number(order.totalAmount);
  const amountFormatted = Number.isInteger(totalAmountNum)
    ? String(totalAmountNum)
    : totalAmountNum.toFixed(2);

  const env = getEnv();
  const toPhone = order.customer.whatsapp || order.customer.phone;
  const waTpl = await db.whatsAppTemplate.findUnique({
    where: { key: "order_cancelled" },
  });

  // 1. WhatsApp "Order Cancelled" notification
  if (toPhone && (waTpl || isWhatsAppGatewayConfigured())) {
    const bodyText = `🌟 Dear ${firstName}, 🌟\n\nWe regret to inform you that your order with Contessa Collection has been canceled. 😞\n\n🛍️ Order Details:\n\nOrder ID: ${order.orderNumber}\n\nItem Name: ${itemsSummary}\n\nOrder Amount: ${amountFormatted} AED\n\nIf you have any questions or require further assistance, please do not hesitate to contact our customer support team.\n\nWe appreciate your understanding and hope to have the opportunity to serve you in the future.\n\nThank you for choosing Contessa Collection.`;
    const waRecord = await db.whatsAppMessage.create({
      data: {
        customerId: order.customer.id,
        templateId: waTpl?.id ?? null,
        toPhone,
        bodyText,
        status: "QUEUED",
      },
    });

    if (isWhatsAppGatewayConfigured()) {
      const templateName =
        env.WHATSAPP_ORDER_CANCELLED_TEMPLATE_NAME?.trim() ||
        waTpl?.key ||
        "order_cancelled";
      const waRes = await sendWhatsAppTemplateViaGateway({
        toPhone,
        templateName,
        languageCode: waTpl?.language || "en",
        bodyParams: [
          firstName,
          order.orderNumber,
          itemsSummary,
          amountFormatted,
        ],
      });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    } else if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) {
      const waRes = await sendWhatsAppMessage({ toPhone, bodyText });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    }
  }

  // 2. Email "Order Cancelled" notification (only if customer has email)
  if (order.customer.email) {
    const appOrigin = (
      env.APP_URL && !env.APP_URL.includes("localhost")
        ? env.APP_URL
        : "https://crm.contessacollection.com"
    ).replace(/\/+$/, "");
    const logoUrl = `${appOrigin}/logo/logo.png`;
    const subject = `Order Cancelled: ${order.orderNumber} · Contessa Collection`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf8f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #ece7df;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 18px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td><img src="${escapeHtml(logoUrl)}" alt="Contessa Collection" height="44" style="display:block;height:44px;width:auto;" /></td>
                  <td style="text-align:right;font-size:12px;letter-spacing:0.08em;color:#78716c;font-weight:600;">ORDER ${escapeHtml(order.orderNumber)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h1 style="margin:0 0 8px 0;font-size:22px;font-weight:600;color:#991b1b;">Your order has been cancelled</h1>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.55;color:#57534e;">
                Hello ${escapeHtml(firstName)}, your Contessa Collection order <strong>${escapeHtml(order.orderNumber)}</strong> has been cancelled.
              </p>
              <div style="background-color:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:14px 16px;font-size:13px;color:#1c1917;margin-bottom:20px;">
                <div><strong>Order ID:</strong> ${escapeHtml(order.orderNumber)}</div>
                <div style="margin-top:4px;"><strong>Items:</strong> ${escapeHtml(itemsSummary)}</div>
                ${customerVisibleReason ? `<div style="margin-top:4px;"><strong>Reason:</strong> ${escapeHtml(customerVisibleReason)}</div>` : ""}
              </div>
              <p style="margin:0;font-size:13px;line-height:1.55;color:#57534e;">
                If you have already paid for this order, our support team will assist you with your refund or store credit.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#faf8f5;border-top:1px solid #ece7df;font-size:12px;color:#78716c;">
              If you have any questions, reply to this email or contact us at
              <a href="mailto:help@contessacollection.com" style="color:#c6972c;text-decoration:none;font-weight:600;">help@contessacollection.com</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const emailRecord = await db.emailLog.create({
      data: {
        customerId: order.customer.id,
        toEmail: order.customer.email,
        subject,
        status: "QUEUED",
      },
    });

    if (env.EMAIL_API_KEY && env.EMAIL_FROM_ADDRESS) {
      const emailRes = await sendEmailViaResend({
        to: order.customer.email,
        subject,
        html,
      });
      await db.emailLog.update({
        where: { id: emailRecord.id },
        data: emailRes.ok
          ? {
              status: "SENT",
              providerId: emailRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: emailRes.error ?? "Resend delivery failed",
            },
      });
    }
  }
}

export async function dispatchOrderDeliveredNotifications(params: {
  orderId: string;
  courierName?: string | null;
  trackingNumber?: string | null;
}) {
  await ensureDefaultTemplates();

  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: {
      customer: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          whatsapp: true,
          email: true,
        },
      },
      payments: { where: { status: "PAID" }, select: { amount: true } },
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          product: {
            select: {
              images: {
                orderBy: { position: "asc" },
                select: { url: true, altText: true },
              },
            },
          },
        },
      },
      deliveries: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { courierName: true, trackingNumber: true },
      },
    },
  });

  if (!order) return;

  const firstName =
    order.customer.fullName.trim().split(/\s+/)[0] || order.customer.fullName;
  const itemsSummary =
    order.items
      .map((it) =>
        it.quantity > 1 ? `${it.titleSnapshot} x${it.quantity}` : it.titleSnapshot
      )
      .join(", ") || "Order items";
  const latestDelivery = order.deliveries[0];
  const tracking =
    params.trackingNumber?.trim() ||
    latestDelivery?.trackingNumber?.trim() ||
    "N/A";
  const courier =
    params.courierName?.trim() ||
    latestDelivery?.courierName?.trim() ||
    "Courier";

  const env = getEnv();
  const toPhone = order.customer.whatsapp || order.customer.phone;
  const waTpl = await db.whatsAppTemplate.findUnique({
    where: { key: "order_delivered" },
  });

  // 1. WhatsApp "Order Delivered" notification
  if (toPhone && (waTpl || isWhatsAppGatewayConfigured())) {
    const bodyText = `Hello ${firstName}, 🥳\n\nYour order has been delivered successfully! 📦\n\n🧾 Item: ${itemsSummary}\n🚚 Tracking Number: ${tracking}\n📦 Courier: ${courier}\n\nWe hope you love it! Thank you for shopping with Contessa Collection.`;
    const waRecord = await db.whatsAppMessage.create({
      data: {
        customerId: order.customer.id,
        templateId: waTpl?.id ?? null,
        toPhone,
        bodyText,
        status: "QUEUED",
      },
    });

    if (isWhatsAppGatewayConfigured()) {
      const templateName =
        env.WHATSAPP_ORDER_DELIVERED_TEMPLATE_NAME?.trim() ||
        waTpl?.key ||
        "order_delivered";
      const waRes = await sendWhatsAppTemplateViaGateway({
        toPhone,
        templateName,
        languageCode: waTpl?.language || "en",
        bodyParams: [firstName, itemsSummary, tracking, courier],
      });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    } else if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) {
      const waRes = await sendWhatsAppMessage({ toPhone, bodyText });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    }
  }

  // 2. Email "Order Delivered" notification (only if customer has email)
  if (order.customer.email) {
    const appOrigin = (
      env.APP_URL && !env.APP_URL.includes("localhost")
        ? env.APP_URL
        : "https://crm.contessacollection.com"
    ).replace(/\/+$/, "");
    const logoUrl = `${appOrigin}/logo/logo.png`;
    const subject = `Order Delivered: ${order.orderNumber} · Contessa Collection`;
    const paidAmount = Number(
      order.payments.reduce((sum, p) => sum + Number(p.amount), 0).toFixed(2)
    );
    const totalAmountNum = Number(order.totalAmount);
    const pendingAmount = Math.max(
      0,
      Number((totalAmountNum - paidAmount).toFixed(2))
    );
    const paymentLabel =
      order.paymentStatus === "PAID"
        ? "Paid in full"
        : order.paymentStatus === "PARTIALLY_PAID"
          ? `Partially paid (${escapeHtml(formatAED(paidAmount))})`
          : "Cash on delivery (COD)";

    const itemsHtml = order.items
      .map((it) => {
        const images = it.product?.images ?? [];
        const colorLower = it.colorSnapshot?.trim().toLowerCase() ?? "";
        const rawUrl =
          (colorLower
            ? images.find((img) =>
                img.altText?.toLowerCase().includes(colorLower)
              )?.url
            : null) ??
          images[0]?.url ??
          null;
        const imageUrl =
          rawUrl && rawUrl.startsWith("/") ? `${appOrigin}${rawUrl}` : rawUrl;
        const thumb = imageUrl
          ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(it.titleSnapshot)}" width="48" height="48" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:8px;border:1px solid #e7e5e4;" />`
          : `<div style="width:48px;height:48px;border-radius:8px;border:1px solid #e7e5e4;background:#faf8f5;text-align:center;line-height:48px;color:#a8a29e;">&#128087;</div>`;
        return `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #f0ede8;width:60px;">${thumb}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #f0ede8;font-size:14px;color:#1c1917;">
              <strong>${escapeHtml(it.titleSnapshot)}</strong> &times; ${it.quantity}
            </td>
            <td style="padding:10px 0;border-bottom:1px solid #f0ede8;text-align:right;font-size:14px;font-weight:600;color:#1c1917;white-space:nowrap;">
              ${escapeHtml(formatAED(Number(it.totalPrice)))}
            </td>
          </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf8f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #ece7df;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 18px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td><img src="${escapeHtml(logoUrl)}" alt="Contessa Collection" height="44" style="display:block;height:44px;width:auto;" /></td>
                  <td style="text-align:right;font-size:12px;letter-spacing:0.08em;color:#78716c;font-weight:600;">ORDER ${escapeHtml(order.orderNumber)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h1 style="margin:0 0 8px 0;font-size:22px;font-weight:600;color:#1c1917;">Your order has been delivered!</h1>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.55;color:#57534e;">
                Dear ${escapeHtml(firstName)}, your Contessa Collection order has been delivered successfully. We hope you love your purchase!
              </p>
              <div style="background-color:#faf8f5;border:1px solid #ece7df;border-radius:10px;padding:14px 16px;font-size:13px;color:#1c1917;margin-bottom:20px;">
                <div><strong>Courier:</strong> ${escapeHtml(courier)}</div>
                <div style="margin-top:4px;"><strong>Tracking Number:</strong> ${escapeHtml(tracking)}</div>
              </div>
              <a href="https://contessacollection.com" target="_blank" rel="noreferrer" style="display:inline-block;background-color:#c6972c;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                Visit our store
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h2 style="margin:0 0 10px 0;font-size:15px;font-weight:600;color:#1c1917;">Items &amp; Payment Summary</h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${itemsHtml}</table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;">
                <tr>
                  <td width="45%"></td>
                  <td width="55%">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;color:#57534e;">
                      <tr>
                        <td style="padding:3px 0;">Order Total</td>
                        <td style="padding:3px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(totalAmountNum))}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;color:#15803d;font-weight:600;">Total Paid</td>
                        <td style="padding:3px 0;text-align:right;color:#15803d;font-weight:600;">${escapeHtml(formatAED(paidAmount))}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;font-weight:600;color:#1c1917;">Balance Due</td>
                        <td style="padding:3px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(pendingAmount))}</td>
                      </tr>
                      <tr>
                        <td colspan="2" style="padding-top:6px;font-size:12px;color:#78716c;">Payment: ${paymentLabel}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#faf8f5;border-top:1px solid #ece7df;font-size:12px;color:#78716c;">
              If you have any questions or need an exchange, reply to this email or contact us at
              <a href="mailto:help@contessacollection.com" style="color:#c6972c;text-decoration:none;font-weight:600;">help@contessacollection.com</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const emailRecord = await db.emailLog.create({
      data: {
        customerId: order.customer.id,
        toEmail: order.customer.email,
        subject,
        status: "QUEUED",
      },
    });

    if (env.EMAIL_API_KEY && env.EMAIL_FROM_ADDRESS) {
      const emailRes = await sendEmailViaResend({
        to: order.customer.email,
        subject,
        html,
      });
      await db.emailLog.update({
        where: { id: emailRecord.id },
        data: emailRes.ok
          ? {
              status: "SENT",
              providerId: emailRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: emailRes.error ?? "Resend delivery failed",
            },
      });
    }
  }
}


export async function dispatchPaymentReceivedNotifications(params: {
  orderId: string;
  amount: number;
  method?: string | null;
  reference?: string | null;
}) {
  await ensureDefaultTemplates();

  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: {
      customer: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          whatsapp: true,
          email: true,
        },
      },
      payments: { where: { status: "PAID" }, select: { amount: true } },
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          product: {
            select: {
              images: {
                orderBy: { position: "asc" },
                select: { url: true, altText: true },
              },
            },
          },
        },
      },
    },
  });

  if (!order) return;

  const firstName =
    order.customer.fullName.trim().split(/\s+/)[0] || order.customer.fullName;
  const paidAmount = Number(
    order.payments.reduce((sum, p) => sum + Number(p.amount), 0).toFixed(2)
  );
  const totalAmountNum = Number(order.totalAmount);
  const pendingAmount = Math.max(
    0,
    Number((totalAmountNum - paidAmount).toFixed(2))
  );
  const plainReceived = Number.isInteger(params.amount)
    ? String(params.amount)
    : params.amount.toFixed(2);
  const itemsSummary =
    order.items
      .map((it) =>
        it.quantity > 1 ? `${it.titleSnapshot} x${it.quantity}` : it.titleSnapshot
      )
      .join(", ") || "Order items";
  const methodLabel = params.method?.trim() || "Payment";

  const env = getEnv();
  const toPhone = order.customer.whatsapp || order.customer.phone;
  const waTpl = await db.whatsAppTemplate.findUnique({
    where: { key: "payment_received" },
  });

  // 1. WhatsApp "Order Paid / Payment Received" notification
  if (toPhone && (waTpl || isWhatsAppGatewayConfigured())) {
    const bodyText = `🌟 Hello ${firstName}! 🌟\n\nWe’re happy to let you know that your payment has been successfully received. 💳✨\n\n🛍️ Order Details:\n📌 Order Number: ${order.orderNumber}\n📦 Product(s): ${itemsSummary}\n💰 Amount Paid: ${plainReceived} AED\n\nThank you for shopping with Contessa Collection! 💕\nYour order is now being processed and will be shipped soon. 🚚✨\nPowered By Contessa Collection LLC`;
    const waRecord = await db.whatsAppMessage.create({
      data: {
        customerId: order.customer.id,
        templateId: waTpl?.id ?? null,
        toPhone,
        bodyText,
        status: "QUEUED",
      },
    });

    if (isWhatsAppGatewayConfigured()) {
      const templateName =
        env.WHATSAPP_ORDER_PAID_TEMPLATE_NAME?.trim() ||
        waTpl?.key ||
        "order_paid";
      const waRes = await sendWhatsAppTemplateViaGateway({
        toPhone,
        templateName,
        languageCode: waTpl?.language || "en",
        bodyParams: [firstName, order.orderNumber, itemsSummary, plainReceived],
      });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    } else if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) {
      const waRes = await sendWhatsAppMessage({ toPhone, bodyText });
      await db.whatsAppMessage.update({
        where: { id: waRecord.id },
        data: waRes.ok
          ? {
              status: "SENT",
              providerId: waRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: waRes.error ?? "WhatsApp delivery failed",
            },
      });
    }
  }

  // 2. Email "Payment Received" notification (only if customer has email)
  if (order.customer.email) {
    const appOrigin = (
      env.APP_URL && !env.APP_URL.includes("localhost")
        ? env.APP_URL
        : "https://crm.contessacollection.com"
    ).replace(/\/+$/, "");
    const logoUrl = `${appOrigin}/logo/logo.png`;
    const subject = `Payment Received: ${order.orderNumber} · Contessa Collection`;

    const itemsHtml = order.items
      .map((it) => {
        const images = it.product?.images ?? [];
        const colorLower = it.colorSnapshot?.trim().toLowerCase() ?? "";
        const rawUrl =
          (colorLower
            ? images.find((img) =>
                img.altText?.toLowerCase().includes(colorLower)
              )?.url
            : null) ??
          images[0]?.url ??
          null;
        const imageUrl =
          rawUrl && rawUrl.startsWith("/") ? `${appOrigin}${rawUrl}` : rawUrl;
        const thumb = imageUrl
          ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(it.titleSnapshot)}" width="48" height="48" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:8px;border:1px solid #e7e5e4;" />`
          : `<div style="width:48px;height:48px;border-radius:8px;border:1px solid #e7e5e4;background:#faf8f5;text-align:center;line-height:48px;color:#a8a29e;">&#128087;</div>`;
        return `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #f0ede8;width:60px;">${thumb}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #f0ede8;font-size:14px;color:#1c1917;">
              <strong>${escapeHtml(it.titleSnapshot)}</strong> &times; ${it.quantity}
            </td>
            <td style="padding:10px 0;border-bottom:1px solid #f0ede8;text-align:right;font-size:14px;font-weight:600;color:#1c1917;white-space:nowrap;">
              ${escapeHtml(formatAED(Number(it.totalPrice)))}
            </td>
          </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf8f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #ece7df;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 18px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td><img src="${escapeHtml(logoUrl)}" alt="Contessa Collection" height="44" style="display:block;height:44px;width:auto;" /></td>
                  <td style="text-align:right;font-size:12px;letter-spacing:0.08em;color:#78716c;font-weight:600;">ORDER ${escapeHtml(order.orderNumber)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h1 style="margin:0 0 8px 0;font-size:22px;font-weight:600;color:#1c1917;">Payment received!</h1>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.55;color:#57534e;">
                Dear ${escapeHtml(firstName)}, thank you! We have received your payment of <strong>${escapeHtml(formatAED(params.amount))}</strong> for order <strong>${escapeHtml(order.orderNumber)}</strong>.
              </p>
              <div style="background-color:#faf8f5;border:1px solid #ece7df;border-radius:10px;padding:14px 16px;font-size:13px;color:#1c1917;margin-bottom:20px;">
                <div><strong>Amount Paid:</strong> ${escapeHtml(formatAED(params.amount))}</div>
                <div style="margin-top:4px;"><strong>Method:</strong> ${escapeHtml(methodLabel)}</div>
                ${params.reference ? `<div style="margin-top:4px;"><strong>Reference:</strong> ${escapeHtml(params.reference)}</div>` : ""}
              </div>
              <a href="https://contessacollection.com" target="_blank" rel="noreferrer" style="display:inline-block;background-color:#c6972c;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                Visit our store
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px 32px;">
              <h2 style="margin:0 0 10px 0;font-size:15px;font-weight:600;color:#1c1917;">Items &amp; Payment Summary</h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${itemsHtml}</table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;">
                <tr>
                  <td width="45%"></td>
                  <td width="55%">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;color:#57534e;">
                      <tr>
                        <td style="padding:3px 0;">Order Total</td>
                        <td style="padding:3px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(totalAmountNum))}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;color:#15803d;font-weight:600;">Total Paid</td>
                        <td style="padding:3px 0;text-align:right;color:#15803d;font-weight:600;">${escapeHtml(formatAED(paidAmount))}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;font-weight:600;color:#1c1917;">Balance Due</td>
                        <td style="padding:3px 0;text-align:right;font-weight:600;color:#1c1917;">${escapeHtml(formatAED(pendingAmount))}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#faf8f5;border-top:1px solid #ece7df;font-size:12px;color:#78716c;">
              If you have any questions, reply to this email or contact us at
              <a href="mailto:help@contessacollection.com" style="color:#c6972c;text-decoration:none;font-weight:600;">help@contessacollection.com</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const emailRecord = await db.emailLog.create({
      data: {
        customerId: order.customer.id,
        toEmail: order.customer.email,
        subject,
        status: "QUEUED",
      },
    });

    if (env.EMAIL_API_KEY && env.EMAIL_FROM_ADDRESS) {
      const emailRes = await sendEmailViaResend({
        to: order.customer.email,
        subject,
        html,
      });
      await db.emailLog.update({
        where: { id: emailRecord.id },
        data: emailRes.ok
          ? {
              status: "SENT",
              providerId: emailRes.providerId ?? null,
              sentAt: new Date(),
            }
          : {
              status: "FAILED",
              error: emailRes.error ?? "Resend delivery failed",
            },
      });
    }
  }
}
