import { z } from "zod";

export const sendMessageSchema = z.object({
  channel: z.enum(["whatsapp", "email"]),
  customerId: z.string().trim().min(1, "Customer is required"),
  templateId: z.string().trim().optional().nullable(),
  subject: z.string().trim().max(200).optional().default(""),
  body: z.string().trim().min(2, "Message content is required").max(4000),
});

export const createTemplateSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("whatsapp"),
    key: z.string().trim().min(2).max(80),
    name: z.string().trim().min(2).max(120),
    language: z.enum(["en", "ar"]).default("en"),
    bodyText: z.string().trim().min(2).max(4000),
  }),
  z.object({
    channel: z.literal("email"),
    key: z.string().trim().min(2).max(80),
    name: z.string().trim().min(2).max(120),
    subject: z.string().trim().min(2).max(200),
    bodyHtml: z.string().trim().min(2).max(10000),
  }),
]);
