import { z } from "zod";

export const paymentCreateSchema = z.object({
  orderId: z.string().trim().min(1, "Order is required"),
  method: z.enum([
    "COD",
    "PAYMENT_LINK",
    "BANK_TRANSFER",
    "CARD",
    "CASH",
  ]),
  status: z.enum(["PAID", "PENDING", "FAILED"]).default("PAID"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  reference: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  paidAt: z.string().optional(),
});

export const refundCreateSchema = z.object({
  orderId: z.string().trim().min(1, "Order is required"),
  paymentId: z.string().trim().optional().nullable(),
  amount: z.coerce.number().positive("Refund amount must be greater than 0"),
  reason: z.string().trim().min(2, "Refund reason is required").max(500),
  reference: z.string().trim().max(120).optional().default(""),
});
