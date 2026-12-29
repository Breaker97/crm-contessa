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
    totalUnitsSold: number;
    grossSalesAed: number;
    vatCollectedAed: number;
    taxableBaseAed: number;
    shippingTotalAed: number;
    netCollectedAed: number;
    pendingAed: number;
    totalRefundedAed: number;
    averageOrderValueAed: number;
  };
  dailySales: { label: string; value: number; count: number }[];
  monthlySales: { label: string; value: number; count: number }[];
  ordersBySource: { label: string; value: number }[];
  paymentStatus: { label: string; value: number }[];
  topEmirates: { label: string; value: number; revenue: number }[];
  topProducts: { title: string; sku: string | null; units: number; revenue: number }[];
}

export async function getAnalyticsReport(params?: {
  from?: string;
  to?: string;
  source?: string;
}): Promise<AnalyticsReportData> {
  const fromDate = params?.from ? new Date(`${params.from}T00:00:00.000Z`) : undefined;
  const toDate = params?.to ? new Date(`${params.to}T23:59:59.999Z`) : undefined;
  const sourceFilter =
    params?.source &&
    params.source !== "all" &&
    params.source !== "ALL"
      ? { source: params.source as "WHATSAPP" | "INSTAGRAM" | "DIRECT" | "WEBSITE" | "POPUP_EVENT" }
      : undefined;

  const orderWhere = {
    status: { not: "CANCELLED" as const },
    ...sourceFilter,
    ...(fromDate || toDate
      ? {
          orderedAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
  };

  const [orders, paidAgg, refundAgg, topItems] = await Promise.all([
    db.order.findMany({
      where: orderWhere,
      orderBy: { orderedAt: "asc" },
      select: {
        id: true,
        source: true,
        paymentStatus: true,
        totalAmount: true,
        vatAmount: true,
        shippingFee: true,
        orderedAt: true,
        shippingAddress: { select: { emirate: true } },
      },
    }),
    db.payment.aggregate({
      where: {
        status: "PAID",
        order: orderWhere,
      },
      _sum: { amount: true },
    }),
    db.refund.aggregate({
      where: {
        order: orderWhere,
      },
      _sum: { amount: true },
    }),
    db.orderItem.findMany({
      where: {
        order: orderWhere,
      },
      select: {
        titleSnapshot: true,
        skuSnapshot: true,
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
  const shippingTotalAed = orders.reduce(
    (sum, o) => sum + Number(o.shippingFee),
    0
  );
  const taxableBaseAed = Math.max(
    0,
    grossSalesAed - shippingTotalAed - vatCollectedAed
  );
  const netCollectedAed = Number(paidAgg._sum.amount ?? 0);
  const pendingAed = Math.max(0, grossSalesAed - netCollectedAed);
  const totalOrders = orders.length;
  const totalUnitsSold = topItems.reduce((sum, i) => sum + i.quantity, 0);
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

  const productMap = new Map<
    string,
    { sku: string | null; units: number; revenue: number }
  >();
  for (const item of topItems) {
    const prev = productMap.get(item.titleSnapshot) ?? {
      sku: item.skuSnapshot ?? null,
      units: 0,
      revenue: 0,
    };
    productMap.set(item.titleSnapshot, {
      sku: prev.sku ?? item.skuSnapshot ?? null,
      units: prev.units + item.quantity,
      revenue: prev.revenue + Number(item.totalPrice),
    });
  }

  return {
    summary: {
      totalOrders,
      totalUnitsSold,
      grossSalesAed: Number(grossSalesAed.toFixed(2)),
      vatCollectedAed: Number(vatCollectedAed.toFixed(2)),
      taxableBaseAed: Number(taxableBaseAed.toFixed(2)),
      shippingTotalAed: Number(shippingTotalAed.toFixed(2)),
      netCollectedAed: Number(netCollectedAed.toFixed(2)),
      pendingAed: Number(pendingAed.toFixed(2)),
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
        sku: p.sku,
        units: p.units,
        revenue: Number(p.revenue.toFixed(2)),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10),
  };
}
