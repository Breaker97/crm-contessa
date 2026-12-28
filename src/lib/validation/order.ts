import { z } from "zod";

export const orderItemInputSchema = z.object({
  productId: z.string().trim().optional().nullable(),
  variantId: z.string().trim().optional().nullable(),
  titleSnapshot: z.string().trim().min(1, "Item title is required"),
  skuSnapshot: z.string().trim().optional().nullable(),
  sizeSnapshot: z.string().trim().optional().nullable(),
  colorSnapshot: z.string().trim().optional().nullable(),
  customMeasure: z.record(z.string(), z.string()).optional().nullable(),
  quantity: z.coerce.number().int().min(1).default(1),
  unitPrice: z.coerce.number().min(0),
});

export const orderCreateSchema = z.object({
  customerId: z.string().trim().optional(),
  customerEdits: z
    .object({
      fullName: z.string().trim().min(2).optional(),
      phone: z.string().trim().min(7).optional(),
      secondaryPhone: z.string().trim().optional().nullable(),
      email: z.string().trim().email().or(z.literal("")).optional().nullable(),
    })
    .optional(),
  newAddress: z
    .object({
      label: z.string().trim().optional().default("Delivery"),
      emirate: z.string().trim().min(1).default("Dubai"),
      street: z.string().trim().min(2, "Street address is required"),
      instructions: z.string().trim().optional().default(""),
    })
    .optional(),
  quickCustomer: z
    .object({
      fullName: z.string().trim().min(2, "Customer name is required"),
      phone: z.string().trim().min(7, "Valid mobile number is required"),
      secondaryPhone: z.string().trim().optional().default(""),
      email: z.string().trim().email().or(z.literal("")).optional().default(""),
      emirate: z.string().trim().min(1).default("Dubai"),
      street: z.string().trim().optional().default(""),
      instructions: z.string().trim().optional().default(""),
    })
    .optional(),
  shippingAddressId: z.string().trim().optional().nullable(),
  source: z
    .enum(["WHATSAPP", "INSTAGRAM", "DIRECT", "WEBSITE", "POPUP_EVENT"])
    .default("WHATSAPP"),
  discountType: z.enum(["AED", "PERCENT"]).optional().default("AED"),
  discountValue: z.coerce.number().min(0).optional(),
  discountAmount: z.coerce.number().min(0).default(0),
  shippingFee: z.coerce.number().min(0).default(0),
  includeVat: z.boolean().default(true),
  paymentOption: z.enum(["COD", "PAYMENT_LINK"]).optional().default("COD"),
  generatePaymentLinkForCod: z.boolean().optional().default(false),
  tailoringNotes: z.string().trim().max(2000).optional().default(""),
  internalNotes: z.string().trim().max(2000).optional().default(""),
  isUrgent: z.boolean().optional().default(false),
  expectedDeliveryDate: z.string().optional().default(""),
  customLabel: z.string().trim().max(40).optional().default(""),
  items: z.array(orderItemInputSchema).min(1, "At least one item is required"),
});

export const orderStatusUpdateSchema = z.object({
  status: z
    .enum([
      "DRAFT",
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "TAILORING",
      "READY_TO_SHIP",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
    ])
    .optional(),
  isUrgent: z.boolean().optional(),
  expectedDeliveryDate: z.string().nullable().optional(),
  customLabel: z.string().trim().max(40).nullable().optional(),
  cancellationReason: z.string().trim().max(500).optional(),
  tailoringNotes: z.string().trim().max(2000).optional(),
  internalNotes: z.string().trim().max(2000).optional(),
  discountAmount: z.coerce.number().min(0).optional(),
  shippingFee: z.coerce.number().min(0).optional(),
  items: z.array(orderItemInputSchema).min(1, "At least one item is required").optional(),
});
