import { z } from "zod";

export const deliveryStatusEnum = z.enum([
  "PENDING",
  "LABEL_CREATED",
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FAILED",
  "RETURNED",
]);

export const deliveryCreateSchema = z.object({
  orderId: z.string().trim().min(1, "Order is required"),
  courierName: z.string().trim().min(2, "Courier name is required").max(80),
  trackingNumber: z.string().trim().max(120).optional().default(""),
  awbUrl: z
    .string()
    .trim()
    .url("Enter a valid AWB URL")
    .or(z.literal(""))
    .optional()
    .default(""),
  status: deliveryStatusEnum.default("LABEL_CREATED"),
  shippingCost: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(500).optional().default(""),
});

export const deliveryUpdateSchema = z.object({
  status: deliveryStatusEnum,
  trackingNumber: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});
