import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { getEnv } from "@/lib/env";
import { encryptSecrets } from "@/lib/security/encryption";

export interface AllSettingsSnapshot {
  general: Record<string, unknown>;
  company: Record<string, unknown>;
  currency: Record<string, unknown>;
  invoice: Record<string, unknown>;
  notifications: Record<string, unknown>;
  integrations: Record<
    string,
    {
      isEnabled: boolean;
      publicConfig: Record<string, string>;
      hasSecrets: boolean;
    }
  >;
}

const DEFAULTS: Omit<AllSettingsSnapshot, "integrations"> = {
  general: {
    timezone: "Asia/Dubai",
    defaultLanguage: "en",
    orderPrefix: "CC-",
  },
  company: {
    brandName: "Contessa Collection LLC",
    trnNumber: "100472468600003",
    phone: "+971 58 989 8574",
    email: "help@contessacollection.com",
    address: "Beirut Street, Ajman, UAE",
  },
  currency: {
    defaultCurrency: "AED",
    vatRatePercent: 5,
    vatIncludedInPrices: true,
  },
  invoice: {
    invoicePrefix: "CC-INV-",
    footerNote: "Thank you for choosing Contessa Collection LLC.",
    autoGenerateOnConfirm: true,
  },
  notifications: {
    notifyOnNewOrder: true,
    notifyOnPaymentReceived: true,
    notifyOnShipmentDispatched: true,
    notifyOnReturnRequested: true,
  },
};

export async function getAllSettings(): Promise<AllSettingsSnapshot> {
  const env = getEnv();
  const rows = await db.systemSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const integrationsRows = await db.integrationSetting.findMany();
  const integrations: AllSettingsSnapshot["integrations"] = {
    shopify: {
      isEnabled: Boolean(
        env.SHOPIFY_STORE_DOMAIN &&
          ((env.SHOPIFY_CLIENT_ID && env.SHOPIFY_CLIENT_SECRET) ||
            env.SHOPIFY_ADMIN_ACCESS_TOKEN)
      ),
      publicConfig: { storeDomain: env.SHOPIFY_STORE_DOMAIN },
      hasSecrets: Boolean(
        env.SHOPIFY_CLIENT_SECRET || env.SHOPIFY_ADMIN_ACCESS_TOKEN
      ),
    },
    email: {
      isEnabled: Boolean(env.EMAIL_FROM_ADDRESS && env.EMAIL_API_KEY),
      publicConfig: { fromAddress: env.EMAIL_FROM_ADDRESS },
      hasSecrets: Boolean(env.EMAIL_API_KEY),
    },
    whatsapp: {
      isEnabled: Boolean(
        (env.WHATSAPP_GATEWAY_BASE_URL && env.WHATSAPP_GATEWAY_TOKEN) ||
          (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN)
      ),
      publicConfig: {
        gatewayUrl: env.WHATSAPP_GATEWAY_BASE_URL,
        phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
      },
      hasSecrets: Boolean(
        env.WHATSAPP_GATEWAY_TOKEN || env.WHATSAPP_ACCESS_TOKEN
      ),
    },
    payment: {
      isEnabled: Boolean(env.PAYMENT_SECRET_KEY),
      publicConfig: { gateway: env.PAYMENT_GATEWAY_NAME },
      hasSecrets: Boolean(env.PAYMENT_SECRET_KEY),
    },
  };

  for (const row of integrationsRows) {
    integrations[row.provider] = {
      isEnabled: row.isEnabled,
      publicConfig: (row.publicConfig as Record<string, string>) ?? {},
      hasSecrets: Boolean(row.encryptedSecrets),
    };
  }

  return {
    general: (map.get("crm.general") as Record<string, unknown>) ?? DEFAULTS.general,
    company: (() => {
      const saved = (map.get("crm.company") as Record<string, unknown>) ?? {};
      return {
        brandName: saved.brandName || DEFAULTS.company.brandName,
        trnNumber: saved.trnNumber || DEFAULTS.company.trnNumber,
        phone: saved.phone || DEFAULTS.company.phone,
        email: saved.email || DEFAULTS.company.email,
        address: saved.address || DEFAULTS.company.address,
      };
    })(),
    currency: (map.get("crm.currency") as Record<string, unknown>) ?? DEFAULTS.currency,
    invoice: (map.get("crm.invoice") as Record<string, unknown>) ?? DEFAULTS.invoice,
    notifications:
      (map.get("crm.notifications") as Record<string, unknown>) ??
      DEFAULTS.notifications,
    integrations,
  };
}

export async function saveSystemSection(
  section: string,
  data: Record<string, unknown>
): Promise<void> {
  await db.systemSetting.upsert({
    where: { key: `crm.${section}` },
    update: { value: data as Prisma.InputJsonValue },
    create: {
      key: `crm.${section}`,
      value: data as Prisma.InputJsonValue,
      description: `Contessa CRM ${section} settings`,
    },
  });
}

export async function saveIntegrationConfig(params: {
  provider: string;
  isEnabled: boolean;
  publicConfig: Record<string, string>;
  secrets?: Record<string, string>;
}): Promise<void> {
  const existing = await db.integrationSetting.findUnique({
    where: { provider: params.provider },
  });

  const nonEmptySecrets = params.secrets
    ? Object.fromEntries(
        Object.entries(params.secrets).filter(([, v]) => v.trim().length > 0)
      )
    : {};

  const encryptedSecrets =
    Object.keys(nonEmptySecrets).length > 0
      ? encryptSecrets(nonEmptySecrets)
      : existing?.encryptedSecrets ?? null;

  await db.integrationSetting.upsert({
    where: { provider: params.provider },
    update: {
      isEnabled: params.isEnabled,
      publicConfig: params.publicConfig as Prisma.InputJsonValue,
      encryptedSecrets,
    },
    create: {
      provider: params.provider,
      isEnabled: params.isEnabled,
      publicConfig: params.publicConfig as Prisma.InputJsonValue,
      encryptedSecrets,
    },
  });
}
