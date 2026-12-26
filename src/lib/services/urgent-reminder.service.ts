import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { sendEmailViaResend } from "@/lib/integrations/resend";
import { sendWhatsAppMessage } from "@/lib/integrations/whatsapp";
import { enqueueJob, QUEUE_NAMES } from "@/lib/queue/queues";
import { formatDubaiDate } from "@/lib/utils";

/**
 * Computes 2 days before expectedDeliveryDate at 09:00 AM Asia/Dubai (05:00 UTC).
 */
export function getUrgentReminderRunAt(expectedDeliveryDate: Date): Date {
  const dubaiOffsetMs = 4 * 60 * 60 * 1000;
  const dubaiTarget = new Date(expectedDeliveryDate.getTime() + dubaiOffsetMs);
  dubaiTarget.setUTCDate(dubaiTarget.getUTCDate() - 2);
  // 09:00 AM Asia/Dubai == 05:00 UTC
  return new Date(
    Date.UTC(
      dubaiTarget.getUTCFullYear(),
      dubaiTarget.getUTCMonth(),
      dubaiTarget.getUTCDate(),
      5,
      0,
      0,
      0
    )
  );
}

/**
 * Schedules a BullMQ delayed job + NotificationJob for an urgent order
 * 2 days before delivery at 09:00 AM Asia/Dubai.
 */
export async function scheduleUrgentOrderReminder(params: {
  orderId: string;
  orderNumber: string;
  expectedDeliveryDate: Date;
}) {
  const env = getEnv();
  const runAt = getUrgentReminderRunAt(params.expectedDeliveryDate);
  const delayMs = Math.max(0, runAt.getTime() - Date.now());

  const event = await db.notificationEvent.create({
    data: {
      eventType: "order.urgent_reminder",
      entityId: params.orderId,
      payload: {
        orderNumber: params.orderNumber,
        expectedDeliveryDate: params.expectedDeliveryDate.toISOString(),
        adminWhatsapp: env.ADMIN_WHATSAPP || null,
      },
    },
  });

  await db.notificationJob.create({
    data: {
      eventId: event.id,
      channel: "whatsapp",
      status: "QUEUED",
      runAt,
    },
  });

  if (env.ADMIN_WHATSAPP) {
    enqueueJob(
      QUEUE_NAMES.CUSTOMER_NOTIFICATIONS,
      "admin-urgent-order-reminder",
      {
        customerId: "admin",
        channel: "whatsapp",
        templateKey: "urgent_order_admin_reminder",
        variables: {
          orderNumber: params.orderNumber,
          deliveryDate: formatDubaiDate(params.expectedDeliveryDate),
        },
      },
      { delay: delayMs }
    ).catch(() => {});
  }
}

/**
 * Processes due order delivery reminders (2 days before expectedDeliveryDate at >= 9:00 AM Dubai)
 * for any unfulfilled order (not SHIPPED, DELIVERED, or CANCELLED).
 * Sends both WhatsApp (ADMIN_WHATSAPP) and Email (ADMIN_EMAIL).
 */
export async function processDueUrgentReminders() {
  const env = getEnv();
  const hasWhatsapp = Boolean(
    env.ADMIN_WHATSAPP &&
      env.WHATSAPP_PHONE_NUMBER_ID &&
      env.WHATSAPP_ACCESS_TOKEN
  );
  const hasEmail = Boolean(
    env.ADMIN_EMAIL && env.EMAIL_API_KEY && env.EMAIL_FROM_ADDRESS
  );

  if (!env.ADMIN_WHATSAPP && !env.ADMIN_EMAIL) {
    return {
      sent: 0,
      skipped: true,
      reason: "Neither ADMIN_WHATSAPP nor ADMIN_EMAIL is configured in .env.",
    };
  }

  const twoDaysFromNow = new Date(Date.now() + 2 * 86_400_000 + 4 * 3600_000);

  const dueOrders = await db.order.findMany({
    where: {
      urgentReminderSentAt: null,
      status: { notIn: ["DELIVERED", "CANCELLED", "SHIPPED"] },
      expectedDeliveryDate: {
        not: null,
        lte: twoDaysFromNow,
      },
    },
    include: {
      customer: { select: { fullName: true } },
    },
  });

  let sent = 0;
  for (const order of dueOrders) {
    const deliveryDateStr = order.expectedDeliveryDate
      ? formatDubaiDate(order.expectedDeliveryDate)
      : "Soon";
    const labelStr = order.customLabel ? ` [${order.customLabel}]` : "";
    const urgentPrefix = order.isUrgent ? "URGENT " : "";
    const message = `${urgentPrefix}ORDER DELIVERY REMINDER: ${order.orderNumber}${labelStr} for ${order.customer.fullName} is due for delivery on ${deliveryDateStr} and is not fulfilled yet (Status: ${order.status}).`;

    let deliveredAny = false;

    if (env.ADMIN_WHATSAPP) {
      const res = hasWhatsapp
        ? await sendWhatsAppMessage({
            toPhone: env.ADMIN_WHATSAPP,
            bodyText: message,
          })
        : { ok: false, error: "WhatsApp Cloud API credentials not configured." };

      await db.whatsAppMessage.create({
        data: {
          toPhone: env.ADMIN_WHATSAPP,
          bodyText: message,
          status: res.ok ? "SENT" : "FAILED",
          providerId: res.providerId ?? null,
          error: res.error ?? null,
          sentAt: res.ok ? new Date() : null,
        },
      });
      if (res.ok) deliveredAny = true;
    }

    if (env.ADMIN_EMAIL && hasEmail) {
      const subject = `${urgentPrefix}Order Due ${deliveryDateStr}: ${order.orderNumber} (Unfulfilled)`;
      const html = `<div style="font-family:sans-serif;line-height:1.6"><p><strong>${urgentPrefix}Order Delivery Reminder</strong></p><p>Order <strong>${order.orderNumber}${labelStr}</strong> for <strong>${order.customer.fullName}</strong> has an expected delivery date of <strong>${deliveryDateStr}</strong> and is currently <strong>${order.status}</strong> (not yet fulfilled).</p></div>`;
      const emailRes = await sendEmailViaResend({
        to: env.ADMIN_EMAIL,
        subject,
        html,
      });

      await db.emailLog.create({
        data: {
          toEmail: env.ADMIN_EMAIL,
          subject,
          status: emailRes.ok ? "SENT" : "FAILED",
          providerId: emailRes.providerId ?? null,
          error: emailRes.error ?? null,
          sentAt: emailRes.ok ? new Date() : null,
        },
      });
      if (emailRes.ok) deliveredAny = true;
    }

    if (deliveredAny) {
      await db.order.update({
        where: { id: order.id },
        data: { urgentReminderSentAt: new Date() },
      });
      sent += 1;
    }
  }

  return { sent, checked: dueOrders.length };
}
