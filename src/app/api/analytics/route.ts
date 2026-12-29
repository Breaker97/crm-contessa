import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { getAnalyticsReport } from "@/lib/services/analytics.service";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const source = searchParams.get("source") ?? undefined;
  const format = searchParams.get("format") ?? "json";

  try {
    const report = await getAnalyticsReport({ from, to, source });

    if (format === "csv") {
      const lines = [
        "Section,Label,Orders/Units,Amount (AED)",
        `Summary,Total Orders,${report.summary.totalOrders},`,
        `Summary,Gross Sales,,${report.summary.grossSalesAed.toFixed(2)}`,
        `Summary,UAE VAT Collected (5%),,${report.summary.vatCollectedAed.toFixed(2)}`,
        `Summary,Net Payments Collected,,${report.summary.netCollectedAed.toFixed(2)}`,
        `Summary,Total Refunded,,${report.summary.totalRefundedAed.toFixed(2)}`,
        ...report.dailySales.map(
          (d) => `Daily Sales,${d.label},${d.count},${d.value.toFixed(2)}`
        ),
        ...report.monthlySales.map(
          (m) => `Monthly Sales,${m.label},${m.count},${m.value.toFixed(2)}`
        ),
        ...report.topEmirates.map(
          (e) => `Emirate,${e.label},${e.value},${e.revenue.toFixed(2)}`
        ),
        ...report.topProducts.map(
          (p) =>
            `Top Product,"${p.title.replace(/"/g, '""')}",${p.units},${p.revenue.toFixed(2)}`
        ),
      ];

      return new NextResponse(lines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="contessa-crm-report.csv"`,
        },
      });
    }

    return NextResponse.json({ ok: true, report });
  } catch (err) {
    console.error("GET /api/analytics error:", err);
    return NextResponse.json(
      { error: "Unable to generate analytics report." },
      { status: 500 }
    );
  }
}
