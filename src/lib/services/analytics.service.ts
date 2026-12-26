import { db } from "@/lib/db";

function toDubaiDateKey(date: Date): string {
  const dubaiMs = date.getTime() + 4 * 60 * 60 * 1000;
  return new Date(dubaiMs).toISOString().slice(0, 10);
}

function toDubaiMonthKey(date: Date): string {
  const dubaiMs = date.getTime() + 4 * 60 * 60 * 1000;
  return new Date(dubaiMs).toISOString().slice(0, 7);
}

export interface AnalyticsReportData {
  summary: {
    totalOrders: number;
    grossSalesAed: number;
    vatCollectedAed: number;
    netCollectedAed: number;
    totalRefundedAed: number;
    averageOrderValueAed: number;
  };
  dailySales: { label: string; value: number; count: number }[];
  monthlySales: { label: string; value: number; count: number }[];
  ordersBySource: { label: string; value: number }[];
  paymentStatus: { label: string; value: number }[];
  topEmirates: { label: string; value: number; revenue: number }[];
  topProducts: { title: string; units: number; revenue: number }[];
}

export async function getAnalyticsReport(params?: {
  from?: string;
  to?: string;
}): Promise<AnalyticsReportData> {
  const fromDate = params?.from ? new Date(`${params.from}T00:00:00.000Z`) : undefined;
  const toDate = params?.to ? new Date(`${params.to}T23:59:59.999Z`) : undefined;

  const dateFilter =
    fromDate || toDate
      ? {
          orderedAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : undefined;

  const [orders, paidAgg, refundAgg, topItems] = await Promise.all([
    db.order.findMany({
      where: {
        status: { not: "CANCELLED" },
        ...dateFilter,
      },
      orderBy: { orderedAt: "asc" },
      select: {
        id: true,
        source: true,
        paymentStatus: true,
        totalAmount: true,
        vatAmount: true,
        orderedAt: true,
        shippingAddress: { select: { emirate: true } },
      },
    }),
    db.payment.aggregate({
      where: { status: "PAID" },
      _sum: { amount: true },
    }),
    db.refund.aggregate({
      _sum: { amount: true },
    }),
    db.orderItem.findMany({
      where: {
        order: {
          status: { not: "CANCELLED" },
          ...dateFilter,
        },
      },
      select: {
        titleSnapshot: true,
        quantity: true,
        totalPrice: true,
      },
    }),
  ]);

  const grossSalesAed = orders.reduce(
    (sum, o) => sum + Number(o.totalAmount),
    0
  );
  const vatCollectedAed = orders.reduce(
    (sum, o) => sum + Number(o.vatAmount),
    0
  );
  const totalOrders = orders.length;
  const averageOrderValueAed =
    totalOrders > 0 ? Number((grossSalesAed / totalOrders).toFixed(2)) : 0;

  // Group daily sales (last 14 active days)
  const dailyMap = new Map<string, { value: number; count: number }>();
  const monthlyMap = new Map<string, { value: number; count: number }>();
  const sourceMap = new Map<string, number>();
  const paymentMap = new Map<string, number>();
  const emirateMap = new Map<string, { value: number; revenue: number }>();

  for (const o of orders) {
    const dKey = toDubaiDateKey(o.orderedAt);
    const prevD = dailyMap.get(dKey) ?? { value: 0, count: 0 };
    dailyMap.set(dKey, {
      value: prevD.value + Number(o.totalAmount),
      count: prevD.count + 1,
    });

    const mKey = toDubaiMonthKey(o.orderedAt);
    const prevM = monthlyMap.get(mKey) ?? { value: 0, count: 0 };
    monthlyMap.set(mKey, {
      value: prevM.value + Number(o.totalAmount),
      count: prevM.count + 1,
    });

    sourceMap.set(o.source, (sourceMap.get(o.source) ?? 0) + 1);
    paymentMap.set(
      o.paymentStatus,
      (paymentMap.get(o.paymentStatus) ?? 0) + 1
    );

    const emirate = o.shippingAddress?.emirate ?? "UAE";
    const prevE = emirateMap.get(emirate) ?? { value: 0, revenue: 0 };
    emirateMap.set(emirate, {
      value: prevE.value + 1,
      revenue: prevE.revenue + Number(o.totalAmount),
    });
  }

  const productMap = new Map<string, { units: number; revenue: number }>();
  for (const item of topItems) {
    const prev = productMap.get(item.titleSnapshot) ?? {
      units: 0,
      revenue: 0,
    };
    productMap.set(item.titleSnapshot, {
      units: prev.units + item.quantity,
      revenue: prev.revenue + Number(item.totalPrice),
    });
  }

  return {
    summary: {
      totalOrders,
      grossSalesAed: Number(grossSalesAed.toFixed(2)),
      vatCollectedAed: Number(vatCollectedAed.toFixed(2)),
      netCollectedAed: Number(paidAgg._sum.amount ?? 0),
      totalRefundedAed: Number(refundAgg._sum.amount ?? 0),
      averageOrderValueAed,
    },
    dailySales: Array.from(dailyMap.entries())
      .slice(-14)
      .map(([label, d]) => ({
        label,
        value: Number(d.value.toFixed(2)),
        count: d.count,
      })),
    monthlySales: Array.from(monthlyMap.entries())
      .slice(-6)
      .map(([label, m]) => ({
        label,
        value: Number(m.value.toFixed(2)),
        count: m.count,
      })),
    ordersBySource: Array.from(sourceMap.entries()).map(([label, value]) => ({
      label,
      value,
    })),
    paymentStatus: Array.from(paymentMap.entries()).map(([label, value]) => ({
      label,
      value,
    })),
    topEmirates: Array.from(emirateMap.entries())
      .map(([label, e]) => ({
        label,
        value: e.value,
        revenue: Number(e.revenue.toFixed(2)),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 7),
    topProducts: Array.from(productMap.entries())
      .map(([title, p]) => ({
        title,
        units: p.units,
        revenue: Number(p.revenue.toFixed(2)),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10),
  };
}
