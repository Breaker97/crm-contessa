import { z } from "zod";

export const generalSettingsSchema = z.object({
  timezone: z.string().min(1).default("Asia/Dubai"),
  defaultLanguage: z.enum(["en", "ar"]).default("en"),
  orderPrefix: z.string().min(2).max(12).default("CC-"),
});

export const companySettingsSchema = z.object({
  brandName: z.string().min(2).default("Contessa Collection LLC"),
  trnNumber: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  email: z.string().email().or(z.literal("")).default(""),
  address: z.string().optional().default("Ajman, United Arab Emirates"),
});

export const currencySettingsSchema = z.object({
  defaultCurrency: z.literal("AED").default("AED"),
  vatRatePercent: z.coerce.number().min(0).max(25).default(5),
  vatIncludedInPrices: z.boolean().default(true),
});

export const invoiceSettingsSchema = z.object({
  invoicePrefix: z.string().min(2).max(15).default("CC-INV-"),
  footerNote: z
    .string()
    .max(300)
    .default("Thank you for choosing Contessa Collection LLC."),
  autoGenerateOnConfirm: z.boolean().default(true),
});

export const notificationSettingsSchema = z.object({
  notifyOnNewOrder: z.boolean().default(true),
  notifyOnPaymentReceived: z.boolean().default(true),
  notifyOnShipmentDispatched: z.boolean().default(true),
  notifyOnReturnRequested: z.boolean().default(true),
});

export const integrationUpdateSchema = z.object({
  provider: z.enum(["shopify", "email", "whatsapp", "payment", "r2"]),
  isEnabled: z.boolean(),
  publicConfig: z.record(z.string(), z.string()).default({}),
  secrets: z.record(z.string(), z.string()).optional(),
});

export const settingsPayloadSchema = z.object({
  section: z.enum([
    "general",
    "company",
    "currency",
    "invoice",
    "notifications",
  ]),
  data: z.record(z.string(), z.unknown()),
});
