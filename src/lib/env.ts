import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1).optional(),
  DIRECT_URL: z.string().min(1).optional(),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  AUTH_SECRET: z
    .string()
    .min(32, "AUTH_SECRET must be at least 32 characters")
    .default("contessa-dev-secret-key-minimum-32-chars-2026"),
  ADMIN_EMAIL: z.string().email().default("admin@contessacollection.ae"),
  ADMIN_PASSWORD: z.string().min(8).default("ChangeMe123!"),
  ADMIN_NAME: z.string().min(1).default("Contessa Admin"),
  ADMIN_WHATSAPP: z.string().optional().default(""),
  ADMIN_1_NAME: z.string().default("Faizan"),
  ADMIN_1_EMAIL: z.string().optional().default(""),
  ADMIN_1_WHATSAPP: z.string().optional().default(""),
  ADMIN_2_NAME: z.string().default("Shahnaz"),
  ADMIN_2_EMAIL: z.string().optional().default(""),
  ADMIN_2_WHATSAPP: z.string().optional().default(""),
  ADMIN_3_NAME: z.string().default("Malik Asad"),
  ADMIN_3_EMAIL: z.string().optional().default(""),
  ADMIN_3_WHATSAPP: z.string().optional().default(""),
  ADMIN_SECURITY_PROMPT: z
    .string()
    .default("Last 4 digits of your Emirates ID"),
  ADMIN_1_SECURITY_CODE: z.string().optional().default(""),
  ADMIN_2_SECURITY_CODE: z.string().optional().default(""),
  ADMIN_3_SECURITY_CODE: z.string().optional().default(""),
  CRON_SECRET: z.string().optional().default(""),
  ALLOW_ENV_ADMIN_FALLBACK: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  R2_ACCOUNT_ID: z.string().optional().default(""),
  R2_ACCESS_KEY_ID: z.string().optional().default(""),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(""),
  R2_BUCKET_NAME: z.string().default("contessa-crm-assets"),
  R2_ENDPOINT: z.string().optional().default(""),
  R2_PUBLIC_URL: z.string().optional().default(""),
  SHOPIFY_STORE_DOMAIN: z.string().optional().default(""),
  SHOPIFY_CLIENT_ID: z.string().optional().default(""),
  SHOPIFY_CLIENT_SECRET: z.string().optional().default(""),
  SHOPIFY_ADMIN_ACCESS_TOKEN: z.string().optional().default(""),
  SHOPIFY_WEBHOOK_SECRET: z.string().optional().default(""),
  SHOPIFY_API_VERSION: z.string().default("2025-01"),
  EMAIL_FROM_ADDRESS: z.string().optional().default(""),
  EMAIL_API_KEY: z.string().optional().default(""),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
  WHATSAPP_BUSINESS_ACCOUNT_ID: z.string().optional().default(""),
  WHATSAPP_ACCESS_TOKEN: z.string().optional().default(""),
  WHATSAPP_GATEWAY_BASE_URL: z.string().default("https://contessaoffice.com"),
  WHATSAPP_GATEWAY_TOKEN: z.string().optional().default(""),
  WHATSAPP_OTP_TEMPLATE_NAME: z.string().default("admin_otp"),
  WHATSAPP_ORDER_CREATED_TEMPLATE_NAME: z.string().default("order_created"),
  WHATSAPP_ORDER_FULFILLED_TEMPLATE_NAME: z
    .string()
    .default("order_fulfilled"),
  WHATSAPP_ORDER_CANCELLED_TEMPLATE_NAME: z
    .string()
    .default("order_cancelled"),
  WHATSAPP_ORDER_DELIVERED_TEMPLATE_NAME: z
    .string()
    .default("order_delivered"),
  WHATSAPP_ORDER_PAID_TEMPLATE_NAME: z.string().default("order_paid"),
  PAYMENT_GATEWAY_NAME: z.string().optional().default("Paymob UAE"),
  PAYMENT_SECRET_KEY: z.string().optional().default(""),
  PAYMOB_BASE_URL: z.string().default("https://uae.paymob.com"),
  PAYMOB_SECRET_KEY: z.string().optional().default(""),
  PAYMOB_PUBLIC_KEY: z.string().optional().default(""),
  PAYMOB_INTEGRATION_IDS: z.string().optional().default(""),
  PAYMOB_HMAC_SECRET: z.string().optional().default(""),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.flatten());
    throw new Error("Invalid environment configuration");
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
