import { z } from "zod";

export const productVariantInputSchema = z.object({
  title: z.string().trim().min(1, "Variant title is required"),
  sku: z.string().trim().max(80).optional().default(""),
  size: z.string().trim().max(40).optional().default(""),
  color: z.string().trim().max(60).optional().default(""),
  price: z.coerce.number().min(0, "Price must be >= 0"),
  compareAtPrice: z.coerce.number().min(0).optional().nullable(),
  inventoryQty: z.coerce.number().int().min(0).optional().nullable(),
});

export const productImageInputSchema = z.object({
  url: z.string().trim().min(1),
  r2Key: z.string().trim().optional().nullable(),
  altText: z.string().trim().max(200).optional().default(""),
});

export const customProductCreateSchema = z.object({
  title: z.string().trim().min(2, "Product name is required").max(180),
  description: z.string().trim().max(5000).optional().default(""),
  category: z.string().trim().max(80).optional().default("Abaya"),
  sku: z.string().trim().max(80).optional().default(""),
  basePrice: z.coerce.number().min(0, "Price must be >= 0"),
  compareAtPrice: z.coerce.number().min(0).optional().nullable(),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).default("ACTIVE"),
  variants: z.array(productVariantInputSchema).optional().default([]),
  images: z.array(productImageInputSchema).optional().default([]),
});

export const customProductUpdateSchema = customProductCreateSchema;
