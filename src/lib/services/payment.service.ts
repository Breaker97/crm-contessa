import { db } from "@/lib/db";
import type { PaymentStatus, Prisma } from "@prisma/client";
import type {
  paymentCreateSchema,
  refundCreateSchema,
} from "@/lib/validation/payment";
import type { z } from "zod";

async function recalculateOrderAndCustomerBalances(
  tx: Prisma.TransactionClient,
  orderId: string
) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      payments: { where: { status: "PAID" } },
      refunds: true,
    },
  });
  if (!order) return;

  const totalPaid = order.payments.reduce(
    (sum, p) => sum + Number(p.amount),
    0
  );
  const totalRefunded = order.refunds.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const netPaid = Math.max(0, totalPaid - totalRefunded);
  const orderTotal = Number(order.totalAmount);

  let nextPaymentStatus: PaymentStatus = "PENDING";
  if (totalRefunded > 0 && netPaid === 0 && totalPaid > 0) {
    nextPaymentStatus = "REFUNDED";
  } else if (totalRefunded > 0 && netPaid < orderTotal) {
    nextPaymentStatus = "PARTIALLY_REFUNDED";
  } else if (netPaid >= orderTotal && orderTotal > 0) {
    nextPaymentStatus = "PAID";
  } else if (netPaid > 0) {
    nextPaymentStatus = "PARTIALLY_PAID";
  }

  await tx.order.update({
    where: { id: orderId },
    data: { paymentStatus: nextPaymentStatus },
  });

  // Recalculate customer outstandingBalance across all non-cancelled orders
  const customerOrders = await tx.order.findMany({
    where: {
      customerId: order.customerId,
      status: { not: "CANCELLED" },
    },
    include: {
      payments: { where: { status: "PAID" } },
      refunds: true,
    },
  });

  const outstanding = customerOrders.reduce((acc, o) => {
    const paid = o.payments.reduce((s, p) => s + Number(p.amount), 0);
    const ref = o.refunds.reduce((s, r) => s + Number(r.amount), 0);
    const net = Math.max(0, paid - ref);
    return acc + Math.max(0, Number(o.totalAmount) - net);
  }, 0);

  await tx.customer.update({
    where: { id: order.customerId },
    data: { outstandingBalance: Number(outstanding.toFixed(2)) },
  });
}

export async function listPayments(params: {
  search?: string;
  status?: string;
  method?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const q = params.search?.trim() ?? "";

  const where: Prisma.PaymentWhereInput = {
    AND: [
      params.status && params.status !== "all"
        ? { status: params.status as PaymentStatus }
        : {},
      params.method && params.method !== "all"
        ? { method: params.method as Prisma.EnumPaymentMethodFilter }
        : {},
      q
        ? {
            OR: [
              { reference: { contains: q, mode: "insensitive" } },
              {
                order: {
                  orderNumber: { contains: q, mode: "insensitive" },
                },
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

  const [total, items, paidAgg, refundAgg, pendingOrdersCount] =
    await Promise.all([
      db.payment.count({ where }),
      db.payment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              totalAmount: true,
              customer: { select: { id: true, fullName: true } },
            },
          },
        },
      }),
      db.payment.aggregate({
        where: { status: "PAID" },
        _sum: { amount: true },
      }),
      db.refund.aggregate({
        _sum: { amount: true },
      }),
      db.order.count({
        where: {
          status: { not: "CANCELLED" },
          paymentStatus: { in: ["PENDING", "PARTIALLY_PAID"] },
        },
      }),
    ]);

  return {
    items: items.map((p) => ({
      id: p.id,
      orderId: p.order.id,
      orderNumber: p.order.orderNumber,
      customerId: p.order.customer.id,
      customerName: p.order.customer.fullName,
      method: p.method,
      status: p.status,
      amount: Number(p.amount),
      currency: p.currency,
      reference: p.reference,
      paidAt: p.paidAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    summary: {
      totalCollectedAed: Number(paidAgg._sum.amount ?? 0),
      totalRefundedAed: Number(refundAgg._sum.amount ?? 0),
      pendingOrdersCount,
    },
  };
}

export async function recordPayment(
  input: z.infer<typeof paymentCreateSchema>
) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: input.orderId } });
    if (!order) {
      throw new Error("Order not found.");
    }

    const payment = await tx.payment.create({
      data: {
        orderId: input.orderId,
        method: input.method,
        status: input.status,
        amount: input.amount,
        currency: "AED",
        reference: input.reference || null,
        notes: input.notes || null,
        paidAt:
          input.status === "PAID"
            ? input.paidAt
              ? new Date(input.paidAt)
              : new Date()
            : null,
      },
    });

    await recalculateOrderAndCustomerBalances(tx, input.orderId);
    return payment;
  });
}

export async function issueRefund(input: z.infer<typeof refundCreateSchema>) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: input.orderId },
      include: {
        payments: { where: { status: "PAID" } },
        refunds: true,
      },
    });
    if (!order) {
      throw new Error("Order not found.");
    }

    const totalPaid = order.payments.reduce((s, p) => s + Number(p.amount), 0);
    const alreadyRefunded = order.refunds.reduce(
      (s, r) => s + Number(r.amount),
      0
    );
    const maxRefundable = Math.max(0, totalPaid - alreadyRefunded);

    if (input.amount > maxRefundable) {
      throw new Error(
        `Maximum refundable amount for this order is AED ${maxRefundable.toFixed(2)}.`
      );
    }

    const refund = await tx.refund.create({
      data: {
        orderId: input.orderId,
        paymentId: input.paymentId || null,
        amount: input.amount,
        currency: "AED",
        reason: input.reason,
        reference: input.reference || null,
      },
    });

    await recalculateOrderAndCustomerBalances(tx, input.orderId);
    return refund;
  });
}

export async function getPayableOrderOptions() {
  const orders = await db.order.findMany({
    where: { status: { not: "CANCELLED" } },
    orderBy: { orderedAt: "desc" },
    take: 100,
    include: {
      customer: { select: { fullName: true } },
      payments: { where: { status: "PAID" }, select: { amount: true } },
      refunds: { select: { amount: true } },
    },
  });

  return orders.map((o) => {
    const paid = o.payments.reduce((s, p) => s + Number(p.amount), 0);
    const refunded = o.refunds.reduce((s, r) => s + Number(r.amount), 0);
    const netPaid = Math.max(0, paid - refunded);
    const balanceDue = Math.max(0, Number(o.totalAmount) - netPaid);

    return {
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customer.fullName,
      totalAmount: Number(o.totalAmount),
      netPaid,
      balanceDue,
      paymentStatus: o.paymentStatus,
    };
  });
}
