import { db } from "@/lib/db";
import type { DeliveryStatus, Prisma } from "@prisma/client";
import type { deliveryCreateSchema } from "@/lib/validation/shipping";
import type { z } from "zod";

function mapDeliveryToOrderStatus(status: DeliveryStatus) {
  if (status === "DELIVERED") return "DELIVERED" as const;
  if (
    status === "PICKED_UP" ||
    status === "IN_TRANSIT" ||
    status === "OUT_FOR_DELIVERY"
  ) {
    return "SHIPPED" as const;
  }
  return null;
}

export async function listDeliveries(params: {
  search?: string;
  status?: string;
  courier?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const q = params.search?.trim() ?? "";

  const where: Prisma.DeliveryWhereInput = {
    AND: [
      params.status && params.status !== "all"
        ? { status: params.status as DeliveryStatus }
        : {},
      params.courier && params.courier !== "all"
        ? { courierName: params.courier }
        : {},
      q
        ? {
            OR: [
              { trackingNumber: { contains: q, mode: "insensitive" } },
              { courierName: { contains: q, mode: "insensitive" } },
              {
                order: { orderNumber: { contains: q, mode: "insensitive" } },
              },
              {
                order: {
                  customer: {
                    fullName: { contains: q, mode: "insensitive" },
                  },
                },
              },
            ],
          }
        : {},
    ],
  };

  const [
    total,
    items,
    pendingCount,
    inTransitCount,
    deliveredCount,
    courierGroups,
  ] = await Promise.all([
    db.delivery.count({ where }),
    db.delivery.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            customer: { select: { id: true, fullName: true, phone: true } },
            shippingAddress: { select: { emirate: true, country: true } },
          },
        },
      },
    }),
    db.delivery.count({
      where: { status: { in: ["PENDING", "LABEL_CREATED"] } },
    }),
    db.delivery.count({
      where: {
        status: { in: ["PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY"] },
      },
    }),
    db.delivery.count({ where: { status: "DELIVERED" } }),
    db.delivery.groupBy({ by: ["courierName"] }),
  ]);

  return {
    items: items.map((d) => ({
      id: d.id,
      orderId: d.order.id,
      orderNumber: d.order.orderNumber,
      customerId: d.order.customer.id,
      customerName: d.order.customer.fullName,
      emirate: d.order.shippingAddress?.emirate ?? "UAE",
      courierName: d.courierName,
      trackingNumber: d.trackingNumber,
      awbUrl: d.awbUrl,
      status: d.status,
      shippingCost: Number(d.shippingCost),
      dispatchedAt: d.dispatchedAt?.toISOString() ?? null,
      deliveredAt: d.deliveredAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    couriers: courierGroups.map((g) => g.courierName),
    summary: {
      pendingCount,
      inTransitCount,
      deliveredCount,
    },
  };
}

export async function createDelivery(
  input: z.infer<typeof deliveryCreateSchema>
) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: input.orderId } });
    if (!order) {
      throw new Error("Order not found.");
    }

    const now = new Date();
    const isDispatched = [
      "PICKED_UP",
      "IN_TRANSIT",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
    ].includes(input.status);

    const delivery = await tx.delivery.create({
      data: {
        orderId: input.orderId,
        courierName: input.courierName,
        trackingNumber: input.trackingNumber || null,
        awbUrl: input.awbUrl || null,
        status: input.status,
        shippingCost: input.shippingCost,
        dispatchedAt: isDispatched ? now : null,
        deliveredAt: input.status === "DELIVERED" ? now : null,
        notes: input.notes || null,
      },
    });

    const mappedOrderStatus = mapDeliveryToOrderStatus(input.status);
    if (mappedOrderStatus) {
      await tx.order.update({
        where: { id: input.orderId },
        data: { status: mappedOrderStatus },
      });
    }

    return delivery;
  });
}

export async function updateDeliveryStatus(params: {
  id: string;
  status: DeliveryStatus;
  trackingNumber?: string;
  notes?: string;
}) {
  return db.$transaction(async (tx) => {
    const existing = await tx.delivery.findUnique({
      where: { id: params.id },
    });
    if (!existing) {
      throw new Error("NOT_FOUND");
    }

    const now = new Date();
    const isDispatched = [
      "PICKED_UP",
      "IN_TRANSIT",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
    ].includes(params.status);

    const updated = await tx.delivery.update({
      where: { id: params.id },
      data: {
        status: params.status,
        trackingNumber:
          params.trackingNumber !== undefined
            ? params.trackingNumber || null
            : existing.trackingNumber,
        notes:
          params.notes !== undefined ? params.notes || null : existing.notes,
        dispatchedAt:
          isDispatched && !existing.dispatchedAt ? now : existing.dispatchedAt,
        deliveredAt:
          params.status === "DELIVERED"
            ? existing.deliveredAt ?? now
            : existing.deliveredAt,
      },
    });

    const mappedOrderStatus = mapDeliveryToOrderStatus(params.status);
    if (mappedOrderStatus) {
      await tx.order.update({
        where: { id: existing.orderId },
        data: { status: mappedOrderStatus },
      });
    }

    return updated;
  });
}

export async function getShippableOrderOptions() {
  const orders = await db.order.findMany({
    where: { status: { not: "CANCELLED" } },
    orderBy: { orderedAt: "desc" },
    take: 100,
    select: {
      id: true,
      orderNumber: true,
      status: true,
      customer: { select: { fullName: true } },
      shippingAddress: { select: { emirate: true } },
    },
  });

  return orders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    customerName: o.customer.fullName,
    emirate: o.shippingAddress?.emirate ?? "UAE",
  }));
}
