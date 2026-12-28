import { z } from "zod";

export const returnStatusEnum = z.enum([
  "REQUESTED",
  "APPROVED",
  "RECEIVED",
  "INSPECTED",
  "REFUNDED",
  "REJECTED",
]);

export const exchangeStatusEnum = z.enum([
  "REQUESTED",
  "APPROVED",
  "IN_PRODUCTION",
  "SHIPPED",
  "COMPLETED",
  "REJECTED",
]);

export const createReturnSchema = z.object({
  type: z.literal("return"),
  orderId: z.string().trim().min(1, "Order is required"),
  reason: z.string().trim().min(2, "Reason is required").max(500),
  notes: z.string().trim().max(1000).optional().default(""),
  items: z
    .array(
      z.object({
        orderItemId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).default(1),
        conditionNotes: z.string().trim().max(300).optional().default(""),
      })
    )
    .min(1, "Select at least one item"),
});

export const createExchangeSchema = z.object({
  type: z.literal("exchange"),
  orderId: z.string().trim().min(1, "Order is required"),
  reason: z.string().trim().min(2, "Reason is required").max(500),
  notes: z.string().trim().max(1000).optional().default(""),
  customPrice: z.coerce.number().min(0).default(0),
  deliveryCharge: z.coerce.number().min(0).default(0),
  generatePaymentLink: z.boolean().optional().default(false),
  replacementItems: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        size: z.string().trim().max(40).optional().default(""),
        color: z.string().trim().max(60).optional().default(""),
        quantity: z.coerce.number().int().min(1).default(1),
        unitPrice: z.coerce.number().min(0).default(0),
      })
    )
    .optional()
    .default([]),
  items: z
    .array(
      z.object({
        orderItemId: z.string().trim().min(1),
        requestedSize: z.string().trim().max(40).optional().default(""),
        requestedColor: z.string().trim().max(60).optional().default(""),
        quantity: z.coerce.number().int().min(1).default(1),
      })
    )
    .min(1, "Select at least one item"),
});

export const updateReturnOrExchangeSchema = z.object({
  type: z.enum(["return", "exchange"]),
  status: z.string().min(1),
});
