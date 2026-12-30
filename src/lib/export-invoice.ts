import { formatAED, formatDubaiDate } from "@/lib/utils";

export interface InvoiceExportData {
  invoiceNumber: string;
  orderNumber: string;
  orderedAt: string;
  issuedAt: string;
  currency: string;
  paymentStatus: string;
  source: string;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  vatAmount: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  tailoringNotes: string | null;
  customer: {
    fullName: string;
    phone: string;
    email: string | null;
  };
  shippingAddress: {
    emirate: string;
    city: string | null;
    area: string | null;
    street: string;
    building: string | null;
    country: string;
  } | null;
  items: {
    id: string;
    imageUrl?: string | null;
    titleSnapshot: string;
    sizeSnapshot: string | null;
    colorSnapshot: string | null;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
  payments?: {
    method: string;
    status: string;
  }[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatAddressLines(
  addr: InvoiceExportData["shippingAddress"]
): string[] {
  if (!addr) return [];
  const line1 = [addr.building, addr.street, addr.area]
    .filter(Boolean)
    .join(", ");
  const line2 = [addr.city, addr.emirate, addr.country]
    .filter(Boolean)
    .join(", ");
  return [line1, line2].filter(Boolean);
}

export function buildContessaInvoiceHtml(data: InvoiceExportData): string {
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://crm.contessacollection.com";
  const logoUrl = `${origin}/logo/logo.png`;

  const addrLines = formatAddressLines(data.shippingAddress);
  const paymentMethodRaw =
    data.payments?.find((p) => p.status === "PAID")?.method ??
    data.payments?.[0]?.method ??
    (data.paymentStatus === "PAID" ? "Online / Paid" : "COD");

  const stampText =
    data.paymentStatus === "PAID"
      ? "Paid"
      : data.paymentStatus === "PARTIALLY_PAID"
        ? "Partial Paid"
        : "Pending";
  const stampColor =
    data.paymentStatus === "PAID"
      ? "#15803d"
      : data.paymentStatus === "PARTIALLY_PAID"
        ? "#b45309"
        : "#dc2626";

  const customerLine = [
    escapeHtml(data.customer.fullName),
    data.customer.email ? escapeHtml(data.customer.email) : null,
    escapeHtml(data.customer.phone),
  ]
    .filter(Boolean)
    .join(" &nbsp;|&nbsp; ");

  const itemsRowsHtml = data.items
    .map((item) => {
      const variant = [item.colorSnapshot, item.sizeSnapshot]
        .filter(Boolean)
        .join(" / ");
      const imgSrc = item.imageUrl
        ? item.imageUrl.startsWith("/")
          ? `${origin}${item.imageUrl}`
          : item.imageUrl
        : null;
      const thumb = imgSrc
        ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.titleSnapshot)}" style="width:32px;height:40px;object-fit:cover;border-radius:3px;border:1px solid #d6d3d1;flex-shrink:0;image-rendering:-webkit-optimize-contrast;" />`
        : `<div style="width:32px;height:40px;border-radius:3px;border:1px solid #d6d3d1;background:#faf8f5;display:flex;align-items:center;justify-content:center;color:#78716c;font-size:9px;flex-shrink:0;">—</div>`;
      return `
        <tr style="break-inside:avoid;page-break-inside:avoid;">
          <td style="padding:7px 4px 7px 0;border-bottom:1.25px solid #9e7d1e;vertical-align:top;">
            <div style="display:flex;align-items:flex-start;gap:8px;">
              ${thumb}
              <div>
                <div style="font-size:10px;font-weight:700;color:#8c6d17;line-height:1.3;">${escapeHtml(item.titleSnapshot)}</div>
                ${variant ? `<div style="font-size:9px;color:#1f2937;margin-top:2px;">${escapeHtml(variant)}</div>` : ""}
              </div>
            </div>
          </td>
          <td style="padding:7px 4px;border-bottom:1.25px solid #9e7d1e;vertical-align:top;text-align:center;font-size:10px;font-weight:500;color:#0a0a0a;">${item.quantity}</td>
          <td style="padding:7px 4px;border-bottom:1.25px solid #9e7d1e;vertical-align:top;text-align:right;font-size:10px;font-weight:500;color:#0a0a0a;white-space:nowrap;">${escapeHtml(formatAED(item.unitPrice))}</td>
          <td style="padding:7px 4px;border-bottom:1.25px solid #9e7d1e;vertical-align:top;text-align:right;font-size:9.5px;color:#1f2937;white-space:nowrap;">Tax: 5%</td>
          <td style="padding:7px 0 7px 4px;border-bottom:1.25px solid #9e7d1e;vertical-align:top;text-align:right;font-size:10px;font-weight:600;color:#0a0a0a;white-space:nowrap;">${escapeHtml(formatAED(item.totalPrice))}</td>
        </tr>`;
    })
    .join("");

  const shippingLabel =
    data.shippingFee <= 0
      ? "Free Delivery"
      : formatAED(data.shippingFee);
  const shippingRight =
    data.shippingFee <= 0 ? "Free" : formatAED(data.shippingFee);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(data.orderNumber)} — Contessa Collection</title>
  <style>
    @page { size: A5 portrait; margin: 11mm 8mm 8mm 8mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0a0a0a;
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 10px;
      line-height: 1.4;
      -webkit-font-smoothing: antialiased;
      text-rendering: geometricPrecision;
    }
    .page { width: 100%; max-width: 100%; margin: 0 auto; padding: 6px 4px 4px 4px; position: relative; }
    .gold { color: #8c6d17; }
    .gold-rule { border: 0; border-top: 1.5px solid #9e7d1e; margin: 9px 0; }
    .top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; break-inside: avoid; page-break-inside: avoid; }
    .logo { height: 44px; width: auto; max-width: 120px; object-fit: contain; image-rendering: -webkit-optimize-contrast; }
    .center-brand { text-align: center; flex: 1; }
    .center-brand h1 { margin: 0 0 5px 0; font-size: 19px; font-weight: 700; letter-spacing: 0.1em; color: #0a0a0a; }
    .center-brand .co { font-size: 11.5px; font-weight: 700; color: #0a0a0a; margin-bottom: 1.5px; }
    .center-brand p { margin: 0.5px 0; font-size: 9.25px; color: #1f2937; }
    .order-pill { border: 1.25px solid #0a0a0a; border-radius: 5px; padding: 4px 10px; font-size: 10px; font-weight: 700; letter-spacing: 0.04em; color: #0a0a0a; white-space: nowrap; background: #faf8f5; }
    .customer-row { font-size: 10px; color: #0a0a0a; }
    .customer-row strong { margin-right: 8px; font-size: 10.5px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin: 10px 0 12px 0; break-inside: avoid; page-break-inside: avoid; }
    .info-grid h3 { margin: 0 0 4px 0; font-size: 10.5px; font-weight: 700; color: #0a0a0a; }
    .info-grid p { margin: 1px 0; font-size: 9.25px; color: #1f2937; line-height: 1.4; }
    .info-center { text-align: center; }
    .info-right { text-align: right; }
    .table-wrap { position: relative; }
    table.items { width: 100%; border-collapse: collapse; }
    table.items th { padding: 0 4px 6px 4px; font-size: 9.5px; font-weight: 700; color: #8c6d17; border-bottom: 1.5px solid #9e7d1e; text-transform: uppercase; letter-spacing: 0.04em; }
    table.items th:first-child { text-align: left; padding-left: 0; }
    table.items th:nth-child(2) { text-align: center; width: 34px; }
    table.items th:nth-child(3) { text-align: right; width: 78px; }
    table.items th:nth-child(4) { text-align: right; width: 52px; }
    table.items th:last-child { text-align: right; padding-right: 0; width: 80px; }
    .stamp {
      display: inline-block;
      margin: 10px 0 4px 0;
      transform: rotate(-7deg);
      border: 2.25px solid ${stampColor};
      color: ${stampColor};
      background: rgba(255, 255, 255, 0.92);
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.1em;
      padding: 3px 12px;
      border-radius: 5px;
      opacity: 0.92;
      pointer-events: none;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .bottom { display: grid; grid-template-columns: 1fr 224px; gap: 18px; margin-top: 12px; align-items: start; break-inside: avoid; page-break-inside: avoid; }
    .notes h4 { margin: 0 0 4px 0; font-size: 10.5px; font-weight: 700; color: #0a0a0a; }
    .notes p { margin: 0 0 10px 0; font-size: 9.25px; color: #374151; white-space: pre-wrap; }
    .thanks { font-size: 10.5px; font-weight: 700; color: #8c6d17; margin-top: 14px; }
    .social { margin-top: 5px; display: inline-flex; align-items: center; gap: 5px; font-size: 9.25px; font-weight: 500; color: #0a0a0a; text-decoration: none; }
    .totals { width: 100%; border-collapse: collapse; }
    .totals td { padding: 4px 0; font-size: 9.5px; vertical-align: middle; }
    .totals td.label { font-weight: 700; color: #0a0a0a; }
    .totals td.val { text-align: right; color: #0a0a0a; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .totals tr.sep td { border-top: 1.25px solid #9e7d1e; }
    .totals tr.grand td { border-top: 1.5px solid #9e7d1e; border-bottom: 1.5px solid #9e7d1e; padding: 5px 0; font-size: 10.5px; font-weight: 800; color: #8c6d17; }
    .totals tr.paid td { padding-top: 5px; font-weight: 700; color: #0a0a0a; }
    .sig-row { margin-top: 22px; text-align: right; font-size: 10.5px; color: #666; }
    @media print {
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="top">
      <div style="width:140px;">
        <img src="${escapeHtml(logoUrl)}" alt="Contessa Collection" class="logo" />
      </div>
      <div class="center-brand">
        <h1>INVOICE</h1>
        <div class="co">Contessa Collection LLC</div>
        <p>Beirut Street, Ajman, UAE</p>
        <p>help@contessacollection.com</p>
        <p>www.contessacollection.com</p>
        <p>00971589898574</p>
        <p>100472468600003</p>
      </div>
      <div style="width:140px;text-align:right;">
        <span class="order-pill">${escapeHtml(data.orderNumber)}</span>
      </div>
    </div>

    <hr class="gold-rule" />

    <div class="customer-row">
      <strong>Customer</strong>
      <span>${customerLine}</span>
    </div>

    <hr class="gold-rule" />

    <div class="info-grid">
      <div>
        <h3>Order Overview</h3>
        <p>Amount: ${escapeHtml(formatAED(data.totalAmount))}</p>
        <p>Invoice Number: ${escapeHtml(data.invoiceNumber)}</p>
        <p>Order Number: ${escapeHtml(data.orderNumber)}</p>
        <p>Order Date: ${escapeHtml(formatDubaiDate(data.orderedAt))}</p>
      </div>
      <div class="info-center">
        <h3>Shipping Address</h3>
        <p>${escapeHtml(data.customer.fullName)}</p>
        <p>${escapeHtml(data.customer.phone)}</p>
        ${addrLines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}
      </div>
      <div class="info-right">
        <h3>Payment Information</h3>
        <p>${escapeHtml(data.customer.fullName)}</p>
        ${addrLines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}
        <p>#${escapeHtml(paymentMethodRaw)}</p>
      </div>
    </div>

    <div class="table-wrap">
      <table class="items">
        <thead>
          <tr>
            <th>Items</th>
            <th>Qty</th>
            <th>Price</th>
            <th>Tax</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRowsHtml}
        </tbody>
      </table>
    </div>

    <div class="bottom">
      <div class="notes">
        <h4>Notes</h4>
        ${data.tailoringNotes ? `<p>${escapeHtml(data.tailoringNotes)}</p>` : `<p style="color:#999;">—</p>`}
        <div><span class="stamp">${escapeHtml(stampText)}</span></div>
        <div class="thanks">Thank you for your purchase</div>
        <div class="social">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
          <span>@contessa_collection</span>
        </div>
      </div>

      <div>
        <table class="totals">
          <tr>
            <td class="label">Subtotal</td>
            <td class="val">${escapeHtml(formatAED(data.subtotal))}</td>
          </tr>
          <tr class="sep">
            <td class="label">Discount</td>
            <td class="val">- ${escapeHtml(formatAED(data.discountAmount))}</td>
          </tr>
          <tr>
            <td class="label">Shipping <span style="font-weight:400;">${escapeHtml(shippingLabel)}</span></td>
            <td class="val">${escapeHtml(shippingRight)}</td>
          </tr>
          <tr>
            <td class="label">Tax <span style="font-weight:400;font-size:10px;color:#666;">(5% incl.)</span></td>
            <td class="val">${escapeHtml(formatAED(data.vatAmount))}</td>
          </tr>
          <tr class="grand">
            <td>Grand total</td>
            <td class="val">${escapeHtml(formatAED(data.totalAmount))}</td>
          </tr>
          <tr class="paid">
            <td class="label">Paid by customer</td>
            <td class="val">${escapeHtml(formatAED(data.paidAmount))}</td>
          </tr>
          ${
            data.pendingAmount > 0
              ? `<tr>
                  <td class="label" style="color:#b45309;">Balance due</td>
                  <td class="val" style="font-weight:700;color:#b45309;">${escapeHtml(formatAED(data.pendingAmount))}</td>
                </tr>`
              : ""
          }
        </table>
      </div>
    </div>
  </div>
  <script>
    window.addEventListener('load', async () => {
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((resolve) => {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', resolve, { once: true });
              })
        )
      );
      setTimeout(() => { window.print(); }, 180);
    });
  </script>
</body>
</html>`;
}

export function openPrintableContessaInvoice(data: InvoiceExportData) {
  const html = buildContessaInvoiceHtml(data);
  const win = window.open("", "_blank", "width=900,height=1050");
  if (!win) {
    return false;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
