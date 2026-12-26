import { z } from "zod";

export const addressInputSchema = z.object({
  label: z.string().trim().max(50).optional().default("Home"),
  country: z.string().trim().min(2, "Country is required").default("UAE"),
  emirate: z.string().trim().min(1, "Emirate / State is required"),
  city: z.string().trim().max(100).optional().default(""),
  area: z.string().trim().max(120).optional().default(""),
  street: z.string().trim().min(2, "Full delivery address is required"),
  building: z.string().trim().max(120).optional().default(""),
  villaFlat: z.string().trim().max(80).optional().default(""),
  postalCode: z.string().trim().max(30).optional().default(""),
  instructions: z.string().trim().max(500).optional().default(""),
  isDefault: z.boolean().optional().default(true),
});

export const sizeGuideSchema = z
  .object({
    r2Key: z.string().trim().nullable().optional(),
    url: z.string().trim().nullable().optional(),
    fileName: z.string().trim().min(1),
    mimeType: z.string().trim().min(1),
  })
  .nullable()
  .optional();

export const customerCreateSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().min(7, "Valid mobile number is required").max(30),
  secondaryPhone: z.string().trim().max(30).optional().default(""),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .or(z.literal(""))
    .optional()
    .default(""),
  whatsapp: z.string().trim().max(30).optional().default(""),
  country: z.string().trim().min(2).default("UAE"),
  city: z.string().trim().max(100).optional().default(""),
  area: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
  sizeGuide: sizeGuideSchema,
  allowDuplicateOverride: z.boolean().optional().default(false),
  initialAddress: addressInputSchema.optional(),
});

export const customerUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().min(7, "Valid mobile number is required").max(30),
  secondaryPhone: z.string().trim().max(30).optional().default(""),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .or(z.literal(""))
    .optional()
    .default(""),
  whatsapp: z.string().trim().max(30).optional().default(""),
  country: z.string().trim().min(2).default("UAE"),
  city: z.string().trim().max(100).optional().default(""),
  area: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
  sizeGuide: sizeGuideSchema,
});

export const duplicateCheckSchema = z.object({
  phone: z.string().trim().optional().default(""),
  whatsapp: z.string().trim().optional().default(""),
  email: z.string().trim().optional().default(""),
  excludeId: z.string().trim().optional(),
});
