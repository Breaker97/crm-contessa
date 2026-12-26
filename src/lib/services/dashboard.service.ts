import { db } from "@/lib/db";
import type {
  DashboardChartsData,
  DashboardStats,
  RecentOrderSummary,
} from "@/types/crm";

function getDubaiDayStart(): Date {
  // Asia/Dubai is UTC+4 year-round
  const now = new Date();
  const dubaiOffsetMs = 4 * 60 * 60 * 1000;
  const dubaiNow = new Date(now.getTime() + dubaiOffsetMs);
  dubaiNow.setUTCHours(0, 0, 0, 0);
  return new Date(dubaiNow.getTime() - dubaiOffsetMs);
}

export async function getDashboardStats(): Promise<{
  stats: DashboardStats;
  charts: DashboardChartsData;
  recentOrders: RecentOrderSummary[];
  urgentOrders: RecentOrderSummary[];
  dbConnected: boolean;
}> {
  const emptyStats: DashboardStats = {
    totalOrders: 0,
    todaysOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
    pendingPayments: 0,
    processingOrders: 0,
    readyToShip: 0,
    deliveredOrders: 0,
    urgentPiecesCount: 0,
    urgentOrdersCount: 0,
  };

  const emptyCharts: DashboardChartsData = {
    dailySales: [],
    monthlySales: [],
    ordersBySource: [],
    paymentStatus: [],
  };

  try {
    const todayStart = getDubaiDayStart();

    const fetchDashboardBatch = () =>
      Promise.all([
        db.order.count({
          where: {
            status: { not: "DRAFT" },
            orderedAt: { gte: todayStart },
          },
        }),
        db.customer.count(),
        db.product.count(),
        db.order.groupBy({
          by: ["status"],
          where: { status: { not: "DRAFT" } },
          _count: { id: true },
        }),
        db.order.groupBy({
          by: ["source"],
          where: { status: { not: "DRAFT" } },
          _count: { id: true },
        }),
        db.order.groupBy({
          by: ["paymentStatus"],
          where: { status: { not: "DRAFT" } },
          _count: { id: true },
        }),
        db.order.findMany({
          where: { status: { not: "DRAFT" } },
          take: 6,
          orderBy: { orderedAt: "desc" },
          include: {
            customer: { select: { fullName: true } },
            shippingAddress: { select: { emirate: true } },
          },
        }),
        db.order.findMany({
          where: {
            OR: [{ isUrgent: true }, { expectedDeliveryDate: { not: null } }],
            status: { notIn: ["DRAFT", "DELIVERED", "CANCELLED"] },
          },
          take: 6,
          orderBy: [{ isUrgent: "desc" }, { expectedDeliveryDate: "asc" }],
          include: {
            customer: { select: { fullName: true } },
            shippingAddress: { select: { emirate: true } },
          },
        }),
        db.order.findMany({
          where: { status: { notIn: ["DRAFT", "CANCELLED"] } },
          orderBy: { orderedAt: "asc" },
          select: { totalAmount: true, orderedAt: true },
        }),
        db.orderItem.aggregate({
          where: {
            order: {
              isUrgent: true,
              status: { notIn: ["DRAFT", "DELIVERED", "CANCELLED"] },
            },
          },
          _sum: { quantity: true },
        }),
        db.order.count({
          where: {
            isUrgent: true,
            status: { notIn: ["DRAFT", "DELIVERED", "CANCELLED"] },
          },
        }),
      ]);

    let results;
    try {
      results = await fetchDashboardBatch();
    } catch (firstErr) {
      const code =
        typeof firstErr === "object" && firstErr && "code" in firstErr
          ? (firstErr as { code?: string }).code
          : undefined;
      if (code === "P1001" || code === "P1017") {
        await new Promise((r) => setTimeout(r, 400));
        results = await fetchDashboardBatch();
      } else {
        throw firstErr;
      }
    }

    const [
      todaysOrders,
      totalCustomers,
      totalProducts,
      statusGroups,
      sourceGroups,
      paymentGroups,
      recentOrderRows,
      urgentOrderRows,
      salesOrderRows,
      urgentItemAgg,
      urgentOrdersCount,
    ] = results;

    let totalOrders = 0;
    let processingOrders = 0;
    let readyToShip = 0;
    let deliveredOrders = 0;
    for (const g of statusGroups) {
      totalOrders += g._count.id;
      if (
        g.status === "CONFIRMED" ||
        g.status === "PROCESSING" ||
        g.status === "TAILORING"
      ) {
        processingOrders += g._count.id;
      } else if (g.status === "READY_TO_SHIP") {
        readyToShip += g._count.id;
      } else if (g.status === "DELIVERED") {
        deliveredOrders += g._count.id;
      }
    }

    const pendingPayments = paymentGroups
      .filter(
        (g) =>
          g.paymentStatus === "PENDING" ||
          g.paymentStatus === "PARTIALLY_PAID"
      )
      .reduce((sum, g) => sum + g._count.id, 0);

    const dailyMap = new Map<string, number>();
    const monthlyMap = new Map<string, number>();
    for (const row of salesOrderRows) {
      const dubaiIso = new Date(
        row.orderedAt.getTime() + 4 * 60 * 60 * 1000
      ).toISOString();
      const dayKey = dubaiIso.slice(0, 10);
      const monthKey = dubaiIso.slice(0, 7);
      dailyMap.set(dayKey, (dailyMap.get(dayKey) ?? 0) + Number(row.totalAmount));
      monthlyMap.set(
        monthKey,
        (monthlyMap.get(monthKey) ?? 0) + Number(row.totalAmount)
      );
    }

    return {
      dbConnected: true,
      stats: {
        totalOrders,
        todaysOrders,
        totalCustomers,
        totalProducts,
        pendingPayments,
        processingOrders,
        readyToShip,
        deliveredOrders,
        urgentPiecesCount: urgentItemAgg._sum.quantity ?? 0,
        urgentOrdersCount,
      },
      charts: {
        dailySales: Array.from(dailyMap.entries())
          .slice(-7)
          .map(([label, value]) => ({
            label,
            value: Number(value.toFixed(2)),
          })),
        monthlySales: Array.from(monthlyMap.entries())
          .slice(-6)
          .map(([label, value]) => ({
            label,
            value: Number(value.toFixed(2)),
          })),
        ordersBySource: sourceGroups.map((g) => ({
          label: g.source,
          value: g._count.id,
        })),
        paymentStatus: paymentGroups.map((g) => ({
          label: g.paymentStatus,
          value: g._count.id,
        })),
      },
      recentOrders: recentOrderRows.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customer.fullName,
        emirate: o.shippingAddress?.emirate ?? "UAE",
        status: o.status,
        paymentStatus: o.paymentStatus,
        totalAmount: Number(o.totalAmount),
        orderedAt: o.orderedAt.toISOString(),
        isUrgent: o.isUrgent,
        expectedDeliveryDate: o.expectedDeliveryDate?.toISOString() ?? null,
        customLabel: o.customLabel,
      })),
      urgentOrders: urgentOrderRows.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customer.fullName,
        emirate: o.shippingAddress?.emirate ?? "UAE",
        status: o.status,
        paymentStatus: o.paymentStatus,
        totalAmount: Number(o.totalAmount),
        orderedAt: o.orderedAt.toISOString(),
        isUrgent: o.isUrgent,
        expectedDeliveryDate: o.expectedDeliveryDate?.toISOString() ?? null,
        customLabel: o.customLabel,
      })),
    };
  } catch (err) {
    console.warn("[DashboardService] Falling back to empty state:", err);
    return {
      dbConnected: false,
      stats: emptyStats,
      charts: emptyCharts,
      recentOrders: [],
      urgentOrders: [],
    };
  }
}
