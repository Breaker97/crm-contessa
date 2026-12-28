import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

async function main() {
  const email = (
    process.env.ADMIN_EMAIL || "admin@contessacollection.ae"
  ).toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "ChangeMe123!";
  const name = process.env.ADMIN_NAME || "Contessa Admin";

  const existing = await prisma.adminUser.findUnique({
    where: { email },
  });

  if (!existing) {
    await prisma.adminUser.deleteMany({
      where: { email: { not: email } },
    });
    await prisma.adminUser.create({
      data: {
        email,
        name,
        passwordHash: hashPassword(password),
        isActive: true,
      },
    });
    console.log(`Seeded single administrator account: ${email}`);
  } else {
    await prisma.adminUser.update({
      where: { email },
      data: {
        name,
        passwordHash: hashPassword(password),
        isActive: true,
      },
    });
    console.log(`Updated single administrator account: ${email}`);
  }

  const defaultSettings = [
    {
      key: "store.profile",
      value: {
        brandName: "Contessa Collection LLC",
        country: "UAE",
        currency: "AED",
        vatRatePercent: 5,
        timezone: "Asia/Dubai",
      },
      description: "Core Contessa Collection UAE business configuration",
    },
    {
      key: "shopify.sync",
      value: {
        mode: "read_only_products",
        ordersIndependent: true,
        customersIndependent: true,
        lastSyncedAt: null,
      },
      description: "Read-only Shopify product catalog integration status",
    },
  ];

  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  const defaultWhatsAppTemplates = [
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

  for (const tpl of defaultWhatsAppTemplates) {
    await prisma.whatsAppTemplate.upsert({
      where: { key: tpl.key },
      update: {},
      create: tpl,
    });
  }

  console.log("System settings and default WhatsApp templates initialized.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
