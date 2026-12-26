export interface DashboardStats {
  totalOrders: number;
  todaysOrders: number;
  totalCustomers: number;
  totalProducts: number;
  pendingPayments: number;
  processingOrders: number;
  readyToShip: number;
  deliveredOrders: number;
  urgentPiecesCount: number;
  urgentOrdersCount: number;
}

export interface ChartSeriesPoint {
  label: string;
  value: number;
}

export interface DashboardChartsData {
  dailySales: ChartSeriesPoint[];
  monthlySales: ChartSeriesPoint[];
  ordersBySource: ChartSeriesPoint[];
  paymentStatus: ChartSeriesPoint[];
}

export interface RecentOrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  emirate: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  orderedAt: string;
  isUrgent: boolean;
  expectedDeliveryDate: string | null;
  customLabel: string | null;
}
