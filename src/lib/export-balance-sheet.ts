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
  const logoUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/logo/logo.png`
      : "/logo/logo.png";

  const generatedDate = formatDubaiDate(new Date());
  const generatedTime = new Date().toLocaleTimeString("en-US", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const totals = params.summaries.reduce(
    (acc, r) => ({
      baseSalary: acc.baseSalary + r.baseSalary,
      previousBalance: acc.previousBalance + r.previousBalance,
      totalAdditions: acc.totalAdditions + r.totalAdditions,
      totalDeductions: acc.totalDeductions + r.totalDeductions,
      totalPayments: acc.totalPayments + r.totalPayments,
      netBalance: acc.netBalance + r.netBalance,
    }),
    {
      baseSalary: 0,
      previousBalance: 0,
      totalAdditions: 0,
      totalDeductions: 0,
      totalPayments: 0,
      netBalance: 0,
    }
  );

  const summaryRowsHtml = params.summaries
    .map((r) => {
      const statusCls =
        r.employmentStatus === "ACTIVE"
          ? "pill-active"
          : r.employmentStatus === "ON_LEAVE"
            ? "pill-warn"
            : "pill-muted";
      return `
      <tr>
        <td>
          <div class="emp-name">${escapeHtml(r.fullName)}</div>
          ${r.employeeCode ? `<div class="emp-code">${escapeHtml(r.employeeCode)}</div>` : ""}
        </td>
        <td>${escapeHtml(r.jobDesignation)}</td>
        <td class="center"><span class="pill ${statusCls}">${escapeHtml(r.employmentStatus.replace(/_/g, " "))}</span></td>
        <td class="num">${escapeHtml(formatAED(r.baseSalary))}</td>
        <td class="num">${escapeHtml(formatAED(r.previousBalance))}</td>
        <td class="num pos">+${escapeHtml(formatAED(r.totalAdditions))}</td>
        <td class="num neg">-${escapeHtml(formatAED(r.totalDeductions))}</td>
        <td class="num">-${escapeHtml(formatAED(r.totalPayments))}</td>
        <td class="num net-cell">${escapeHtml(formatAED(r.netBalance))}</td>
      </tr>`;
    })
    .join("");

  const txRowsHtml = params.transactions
    .map((tx) => {
      const isAdd = tx.transactionType === "ADDITION";
      const isDed = tx.transactionType === "DEDUCTION";
      const badgeCls = isAdd
        ? "pill-active"
        : isDed
          ? "pill-danger"
          : "pill-pay";
      return `
      <tr>
        <td class="mono muted">${escapeHtml(formatDubaiDate(tx.transactionDate))}</td>
        <td class="emp-name">${escapeHtml(tx.employeeName)}</td>
        <td><span class="pill ${badgeCls}">${escapeHtml(tx.transactionType.replace(/_/g, " "))}</span></td>
        <td>
          <div class="reason">${escapeHtml(tx.reason)}</div>
          ${tx.notes ? `<div class="note-sub">${escapeHtml(tx.notes)}</div>` : ""}
        </td>
        <td class="num ${isAdd ? "pos" : isDed ? "neg" : "bold"}">
          ${isAdd ? "+" : "-"}${escapeHtml(formatAED(tx.amount))}
        </td>
      </tr>`;
    })
    .join("");

  const isSingle = params.summaries.length === 1;
  const singleEmp = isSingle ? params.summaries[0] : null;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)} — Contessa Collection</title>
  <style>
    @page { size: A4 portrait; margin: 12mm 12mm 14mm 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1e1b19;
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 11px;
      line-height: 1.4;
      -webkit-font-smoothing: antialiased;
      text-rendering: geometricPrecision;
    }
    .page { width: 100%; max-width: 100%; }

    /* Brand Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 2px solid #b59260;
      margin-bottom: 16px;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .logo { height: 46px; width: auto; max-width: 140px; object-fit: contain; }
    .brand-meta { border-left: 1.5px solid #e6dfd5; padding-left: 12px; }
    .co-name { font-size: 13px; font-weight: 800; color: #543825; letter-spacing: 0.02em; }
    .co-sub { font-size: 9.5px; color: #6c5b51; margin-top: 1px; }
    .doc-meta { text-align: right; }
    .doc-badge {
      display: inline-block;
      background: #543825;
      color: #ffffff;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 5px;
    }
    .doc-period { font-size: 12px; font-weight: 700; color: #1e1b19; margin-top: 5px; }
    .doc-gen { font-size: 9.5px; color: #6c5b51; margin-top: 1px; }

    /* Employee Banner (when single employee) */
    .emp-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #faf2ee;
      border: 1px solid #e2d4c8;
      border-radius: 8px;
      padding: 10px 14px;
      margin-bottom: 14px;
    }
    .emp-banner-title { font-size: 13px; font-weight: 800; color: #1e1b19; }
    .emp-banner-sub { font-size: 10px; color: #6c5b51; margin-top: 1px; }
    .emp-banner-net { text-align: right; }
    .emp-banner-net-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #6c5b51; }
    .emp-banner-net-val { font-size: 16px; font-weight: 800; color: #543825; font-variant-numeric: tabular-nums; margin-top: 1px; }

    /* KPI Strip */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 8px;
      margin-bottom: 18px;
    }
    .kpi {
      border: 1px solid #e7e0d8;
      border-radius: 7px;
      padding: 8px 9px;
      background: #ffffff;
    }
    .kpi.highlight {
      background: #faf2ee;
      border-color: #b59260;
    }
    .kpi-label {
      font-size: 8.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #6c5b51;
    }
    .kpi-val {
      font-size: 11px;
      font-weight: 800;
      color: #1e1b19;
      margin-top: 3px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .kpi.highlight .kpi-val { color: #543825; }

    /* Section Headings */
    .section-title {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: #543825;
      margin: 16px 0 7px 0;
    }
    .section-count { font-size: 9.5px; font-weight: 600; color: #82746d; text-transform: none; letter-spacing: 0; }

    /* Tables */
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; border: 1px solid #e2d4c8; border-radius: 6px; overflow: hidden; }
    thead th {
      background: #faf2ee;
      color: #53443a;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 8px 8px;
      border-bottom: 1.5px solid #d4c3bb;
      text-align: left;
      white-space: nowrap;
    }
    tbody td {
      padding: 8px 8px;
      border-bottom: 1px solid #efe6e3;
      vertical-align: top;
      font-size: 10px;
    }
    tbody tr:last-child td { border-bottom: 0; }
    tbody tr:nth-child(even) { background: #fdfbfa; }

    .emp-name { font-weight: 700; color: #1e1b19; }
    .emp-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9px; color: #6c5b51; margin-top: 1px; }
    .reason { font-weight: 600; color: #1e1b19; }
    .note-sub { font-size: 9px; color: #6c5b51; margin-top: 1px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9.5px; white-space: nowrap; }
    .muted { color: #6c5b51; }
    .center { text-align: center; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .bold { font-weight: 700; }
    .pos { color: #15803d; font-weight: 700; }
    .neg { color: #b91c1c; font-weight: 700; }
    .net-cell { font-weight: 800; color: #543825; background: #faf2ee; }

    /* Pills */
    .pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 8.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .pill-active { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
    .pill-danger { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
    .pill-pay { background: #e0f2fe; color: #075985; border: 1px solid #bae6fd; }
    .pill-warn { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
    .pill-muted { background: #f3f4f6; color: #4b5563; border: 1px solid #e5e7eb; }

    /* Footer & Signatures */
    .footer {
      margin-top: 28px;
      padding-top: 14px;
      border-top: 1px solid #e2d4c8;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .sig-line {
      border-top: 1px solid #82746d;
      padding-top: 5px;
      margin-top: 28px;
      font-size: 9.5px;
      font-weight: 600;
      color: #50453e;
    }
    .footnote {
      margin-top: 18px;
      text-align: center;
      font-size: 9px;
      color: #82746d;
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header">
      <div class="brand">
        <img src="${escapeHtml(logoUrl)}" alt="Contessa Collection" class="logo" />
        <div class="brand-meta">
          <div class="co-name">Contessa Collection LLC</div>
          <div class="co-sub">Beirut Street, Ajman, UAE · TRN: 100472468600003</div>
          <div class="co-sub">help@contessacollection.com · +971 58 989 8574</div>
        </div>
      </div>
      <div class="doc-meta">
        <span class="doc-badge">Salary Statement</span>
        <div class="doc-period">${escapeHtml(params.monthLabel)}</div>
        <div class="doc-gen">Generated ${escapeHtml(generatedDate)} · ${escapeHtml(generatedTime)}</div>
      </div>
    </div>

    ${
      singleEmp
        ? `<div class="emp-banner">
             <div>
               <div class="emp-banner-title">${escapeHtml(singleEmp.fullName)}${singleEmp.employeeCode ? ` <span style="font-weight:600;color:#6c5b51;font-size:11px;">(${escapeHtml(singleEmp.employeeCode)})</span>` : ""}</div>
               <div class="emp-banner-sub">${escapeHtml(singleEmp.jobDesignation)} · Status: ${escapeHtml(singleEmp.employmentStatus.replace(/_/g, " "))}</div>
             </div>
             <div class="emp-banner-net">
               <div class="emp-banner-net-label">Net Payable Balance</div>
               <div class="emp-banner-net-val">${escapeHtml(formatAED(singleEmp.netBalance))}</div>
             </div>
           </div>`
        : ""
    }

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Base Salary</div>
        <div class="kpi-val">${escapeHtml(formatAED(totals.baseSalary))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Prev. Balance</div>
        <div class="kpi-val">${escapeHtml(formatAED(totals.previousBalance))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Additions</div>
        <div class="kpi-val pos">+${escapeHtml(formatAED(totals.totalAdditions))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Deductions</div>
        <div class="kpi-val neg">-${escapeHtml(formatAED(totals.totalDeductions))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Total Paid</div>
        <div class="kpi-val">-${escapeHtml(formatAED(totals.totalPayments))}</div>
      </div>
      <div class="kpi highlight">
        <div class="kpi-label">Net Balance</div>
        <div class="kpi-val">${escapeHtml(formatAED(totals.netBalance))}</div>
      </div>
    </div>

    <div class="section-title">
      <span>Salary Summary</span>
      <span class="section-count">${params.summaries.length} employee${params.summaries.length === 1 ? "" : "s"}</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>Employee</th>
          <th>Designation</th>
          <th class="center">Status</th>
          <th class="num">Monthly</th>
          <th class="num">Prev. Bal.</th>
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
        ? `<div class="section-title">
             <span>Deductions, Additions &amp; Payments Ledger</span>
             <span class="section-count">${params.transactions.length} entr${params.transactions.length === 1 ? "y" : "ies"}</span>
           </div>
           <table>
             <thead>
               <tr>
                 <th style="width:82px;">Date</th>
                 <th style="width:120px;">Employee</th>
                 <th style="width:88px;">Type</th>
                 <th>Description &amp; Notes</th>
                 <th class="num" style="width:110px;">Amount</th>
               </tr>
             </thead>
             <tbody>${txRowsHtml}</tbody>
           </table>`
        : ""
    }

    <div class="footer">
      <div>
        <div class="sig-line">Prepared By (Contessa Collection Management)</div>
      </div>
      <div>
        <div class="sig-line">Employee Acknowledgement &amp; Signature</div>
      </div>
    </div>

    <div class="footnote">
      This is a computer-generated payroll statement from Contessa Collection CRM · All amounts in AED.
    </div>
  </div>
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

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (doc && win) {
    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        win.focus();
        win.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) document.body.removeChild(iframe);
        }, 1500);
      }
    };

    const imgs = Array.from(doc.images);
    if (imgs.length === 0) {
      setTimeout(triggerPrint, 250);
    } else {
      let remaining = imgs.length;
      let printed = false;
      const done = () => {
        remaining -= 1;
        if (remaining <= 0 && !printed) {
          printed = true;
          setTimeout(triggerPrint, 180);
        }
      };
      imgs.forEach((img) => {
        if (img.complete) done();
        else {
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        }
      });
      setTimeout(() => {
        if (!printed) {
          printed = true;
          triggerPrint();
        }
      }, 2500);
    }
  }
}
