import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { sendEmailViaResend } from "@/lib/integrations/resend";
import {
  sendWhatsAppMessage,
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
      "Hello {{name}}, thank you for your Contessa Collection order {{orderNumber}} ({{total}}). We are preparing your order.",
  },
  {
    key: "order_tailoring",
    name: "In Tailoring Update",
    language: "en",
    bodyText:
      "Hello {{name}}, your Contessa Collection order {{orderNumber}} is now in tailoring at our Dubai atelier.",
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
    ...DEFAULT_WHATSAPP_TEMPLATES.map((tpl) =>
      db.whatsAppTemplate.upsert({
        where: { key: tpl.key },
        update: {},
        create: tpl,
      })
    ),
    ...DEFAULT_EMAIL_TEMPLATES.map((tpl) =>
      db.emailTemplate.upsert({
        where: { key: tpl.key },
        update: {},
        create: tpl,
      })
    ),
  ]);
  templatesEnsured = true;
}

function renderTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, k: string) =>
    vars[k] !== undefined ? vars[k] : `{{${k}}}`
  );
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

  const vars: Record<string, string> = {
    name: order.customer.fullName,
    orderNumber: order.orderNumber,
    total: formatAED(Number(order.totalAmount)),
  };

  const [waTpl, emailTpl] = await Promise.all([
    db.whatsAppTemplate.findUnique({ where: { key: "order_created" } }),
    db.emailTemplate.findUnique({ where: { key: "order_created" } }),
  ]);

  const env = getEnv();
  const toPhone = order.customer.whatsapp || order.customer.phone;

  // 1. WhatsApp Order Confirmation
  if (toPhone && waTpl) {
    const bodyText = renderTemplate(waTpl.bodyText, vars);
    const waRecord = await db.whatsAppMessage.create({
      data: {
        customerId: order.customer.id,
        templateId: waTpl.id,
        toPhone,
        bodyText,
        status: "QUEUED",
      },
    });

    if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) {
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
    const html = renderTemplate(emailTpl.bodyHtml, vars);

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
