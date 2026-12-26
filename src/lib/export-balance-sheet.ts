import { formatAED, formatDubaiDate } from "@/lib/utils";

export interface ExportBalanceSummaryRow {
  employeeCode: string | null;
  fullName: string;
  jobDesignation: string;
  employmentStatus: string;
  baseSalary: number;
  previousBalance: number;
  totalAdditions: number;
  totalDeductions: number;
  totalPayments: number;
  netBalance: number;
}

export interface ExportBalanceTxRow {
  employeeName: string;
  transactionType: string;
  reason: string;
  amount: number;
  transactionDate: string;
  notes: string | null;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Downloads an Excel-compatible UTF-8 BOM CSV of the Salary Balance Sheet.
 */
export function downloadBalanceSheetExcel(params: {
  filename: string;
  monthLabel: string;
  summaries: ExportBalanceSummaryRow[];
  transactions: ExportBalanceTxRow[];
}) {
  const lines: string[] = [];
  lines.push(
    `Contessa Collection LLC - Salary Balance Sheet (${params.monthLabel})`
  );
  lines.push("");
  lines.push(
    [
      "Employee Code",
      "Employee Name",
      "Designation",
      "Status",
      "Monthly Salary (AED)",
      "Previous Balance (AED)",
      "Additions (AED)",
      "Deductions (AED)",
      "Paid (AED)",
      "Net Balance (AED)",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  for (const row of params.summaries) {
    lines.push(
      [
        row.employeeCode ?? "",
        row.fullName,
        row.jobDesignation,
        row.employmentStatus,
        row.baseSalary.toFixed(2),
        row.previousBalance.toFixed(2),
        row.totalAdditions.toFixed(2),
        row.totalDeductions.toFixed(2),
        row.totalPayments.toFixed(2),
        row.netBalance.toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  if (params.transactions.length > 0) {
    lines.push("");
    lines.push("Salary Deductions & Adjustments Ledger");
    lines.push(
      ["Date", "Employee", "Type", "Reason", "Amount (AED)", "Notes"]
        .map(escapeCsvCell)
        .join(",")
    );
    for (const tx of params.transactions) {
      lines.push(
        [
          formatDubaiDate(tx.transactionDate),
          tx.employeeName,
          tx.transactionType,
          tx.reason,
          tx.amount.toFixed(2),
          tx.notes ?? "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  }

  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = params.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Opens a clean print-to-PDF view of the Salary Balance Sheet in a hidden iframe.
 */
export function downloadBalanceSheetPdf(params: {
  title: string;
  monthLabel: string;
  summaries: ExportBalanceSummaryRow[];
  transactions: ExportBalanceTxRow[];
}) {
  const summaryRowsHtml = params.summaries
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.fullName)}${r.employeeCode ? ` <span class="muted">(${escapeHtml(r.employeeCode)})</span>` : ""}</td>
        <td>${escapeHtml(r.jobDesignation)}</td>
        <td>${escapeHtml(r.employmentStatus)}</td>
        <td class="num">${escapeHtml(formatAED(r.baseSalary))}</td>
        <td class="num">${escapeHtml(formatAED(r.previousBalance))}</td>
        <td class="num pos">+${escapeHtml(formatAED(r.totalAdditions))}</td>
        <td class="num neg">-${escapeHtml(formatAED(r.totalDeductions))}</td>
        <td class="num">-${escapeHtml(formatAED(r.totalPayments))}</td>
        <td class="num bold">${escapeHtml(formatAED(r.netBalance))}</td>
      </tr>`
    )
    .join("");

  const txRowsHtml = params.transactions
    .map(
      (tx) => `
      <tr>
        <td>${escapeHtml(formatDubaiDate(tx.transactionDate))}</td>
        <td>${escapeHtml(tx.employeeName)}</td>
        <td>${escapeHtml(tx.transactionType)}</td>
        <td>${escapeHtml(tx.reason)}</td>
        <td class="num ${tx.transactionType === "ADDITION" ? "pos" : tx.transactionType === "DEDUCTION" ? "neg" : ""}">
          ${tx.transactionType === "ADDITION" ? "+" : "-"}${escapeHtml(formatAED(tx.amount))}
        </td>
        <td>${escapeHtml(tx.notes ?? "—")}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1c1917; padding: 24px; font-size: 12px; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #d6cbb8; padding-bottom: 12px; margin-bottom: 18px; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    h2 { font-size: 13px; margin: 20px 0 8px; color: #44403c; }
    .muted { color: #78716c; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { border: 1px solid #e7e5e4; padding: 6px 8px; text-align: left; }
    th { background: #f5f5f4; font-size: 11px; color: #57534e; }
    .num { text-align: right; font-family: monospace; white-space: nowrap; }
    .bold { font-weight: 700; }
    .pos { color: #047857; }
    .neg { color: #be123c; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Contessa Collection LLC</h1>
      <div class="muted">${escapeHtml(params.title)} · ${escapeHtml(params.monthLabel)}</div>
    </div>
    <div class="muted">Generated ${escapeHtml(formatDubaiDate(new Date()))}</div>
  </div>

  <h2>Salary Summary</h2>
  <table>
    <thead>
      <tr>
        <th>Employee</th>
        <th>Designation</th>
        <th>Status</th>
        <th class="num">Monthly Salary</th>
        <th class="num">Prev. Balance</th>
        <th class="num">Additions</th>
        <th class="num">Deductions</th>
        <th class="num">Paid</th>
        <th class="num">Net Balance</th>
      </tr>
    </thead>
    <tbody>${summaryRowsHtml}</tbody>
  </table>

  ${
    params.transactions.length > 0
      ? `<h2>Deductions &amp; Adjustments Ledger</h2>
         <table>
           <thead>
             <tr>
               <th>Date</th>
               <th>Employee</th>
               <th>Type</th>
               <th>Reason</th>
               <th class="num">Amount</th>
               <th>Notes</th>
             </tr>
           </thead>
           <tbody>${txRowsHtml}</tbody>
         </table>`
      : ""
  }
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1500);
    }, 250);
  }
}
