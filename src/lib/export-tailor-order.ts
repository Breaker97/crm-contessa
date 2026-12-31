export interface TailorOrderSheetItem {
  title: string;
  imageUrl: string | null;
  color: string;
  size: string;
  quantity: number;
  sleeve: string;
  bust: string;
  hip: string;
  armhole: string;
  shoulder: string;
  length: string;
  customText: string;
}

export interface TailorOrderPrintData {
  orderNumber: string;
  orderedAt: string;
  expectedDeliveryDate?: string | null;
  isUrgent: boolean;
  internationalCountry?: string | null;
  items: TailorOrderSheetItem[];
}

function getTailorDeadlineInfo(expectedDeliveryDate?: string | null): {
  dateText: string;
  statusText: string;
} | null {
  if (!expectedDeliveryDate) return null;
  const due = new Date(expectedDeliveryDate);
  if (Number.isNaN(due.getTime())) return null;

  const dateText = formatDotDateDubai(expectedDeliveryDate);

  const dubaiNowParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const dueParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(due);

  const todayMs = Date.UTC(
    Number(dubaiNowParts.find((p) => p.type === "year")?.value ?? 2026),
    Number(dubaiNowParts.find((p) => p.type === "month")?.value ?? 1) - 1,
    Number(dubaiNowParts.find((p) => p.type === "day")?.value ?? 1)
  );
  const dueMs = Date.UTC(
    Number(dueParts.find((p) => p.type === "year")?.value ?? 2026),
    Number(dueParts.find((p) => p.type === "month")?.value ?? 1) - 1,
    Number(dueParts.find((p) => p.type === "day")?.value ?? 1)
  );

  const days = Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000));
  const statusText =
    days < 0
      ? `${Math.abs(days)} Day${Math.abs(days) === 1 ? "" : "s"} Overdue`
      : days === 0
        ? "DUE TODAY"
        : `${days} Day${days === 1 ? "" : "s"} Left`;

  return { dateText, statusText };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDotDateDubai(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(d);
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  return `${day}.${month}.${year}`;
}

export function shortenModelName(title: string): string {
  const cleaned = title.split(/[/(|–—-]/)[0]?.trim() || title.trim();
  const words = cleaned.split(/\s+/);
  return words.length > 3 ? words.slice(0, 3).join(" ") : cleaned;
}

export function isFeeLineItem(title: string): boolean {
  const t = title.trim().toLowerCase();
  return (
    t === "cash on delivery" ||
    t.includes("cash on delivery fee") ||
    t.includes("cod fee") ||
    t.includes("cod charge") ||
    t.includes("delivery fee") ||
    t.includes("shipping fee")
  );
}

export function buildTailorOrderHtml(data: TailorOrderPrintData): string {
  const dateText = formatDotDateDubai(data.orderedAt);
  const deadline = getTailorDeadlineInfo(data.expectedDeliveryDate);
  const printableItems = data.items.filter((it) => !isFeeLineItem(it.title));
  const finalItems = printableItems.length > 0 ? printableItems : data.items;

  const pagesHtml = finalItems
    .map((item, idx) => {
      const lines: string[] = [
        `Date : ${dateText}`,
        `Order : ${data.orderNumber}`,
        `Model : ${item.title || "—"}`,
      ];
      if (item.color.trim()) lines.push(`Color : ${item.color.trim()}`);
      if (item.size.trim()) lines.push(`Size : ${item.size.trim()}`);
      if (item.sleeve.trim()) lines.push(`Sleeve : ${item.sleeve.trim()}`);
      if (item.bust.trim()) lines.push(`Bust : ${item.bust.trim()}`);
      if (item.hip.trim()) lines.push(`Hip : ${item.hip.trim()}`);
      if (item.armhole.trim()) lines.push(`Armhole : ${item.armhole.trim()}`);
      if (item.shoulder.trim()) lines.push(`Shoulder : ${item.shoulder.trim()}`);
      if (item.length.trim()) lines.push(`Length : ${item.length.trim()}`);

      const extraLines = item.customText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const isLast = idx === finalItems.length - 1;
      const linesHtml = lines
        .map((line) => `<div class="spec-line">${escapeHtml(line)}</div>`)
        .join("");

      const urgentStampHtml = data.isUrgent
        ? `<div class="urgent-stamp">URGENT</div>`
        : "";

      const deadlineHtml = deadline
        ? `<div class="deadline-box">
             <div class="deadline-label">Ready Before ${escapeHtml(deadline.dateText)}</div>
             <div class="deadline-sub">${escapeHtml(deadline.statusText)} · Finish before delivery date</div>
           </div>`
        : "";

      const notesHtml =
        extraLines.length > 0
          ? `<div class="notes-box">
               <div class="notes-label">Notes</div>
               ${extraLines.map((line) => `<div class="notes-line">${escapeHtml(line)}</div>`).join("")}
             </div>`
          : "";

      const intlHtml = data.internationalCountry
        ? `<div class="intl-badge">✈ INTERNATIONAL · ${escapeHtml(data.internationalCountry.toUpperCase())}</div>`
        : "";

      const imageHtml = item.imageUrl
        ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" class="garment-photo" />`
        : `<div class="no-photo">No Product Photo</div>`;

      return `
      <section class="sheet${isLast ? " last" : ""}">
        ${imageHtml}
        <div class="left-stack">
          <div class="spec-box">
            ${linesHtml}
          </div>
          ${intlHtml}
          ${notesHtml}
          ${urgentStampHtml}
          ${deadlineHtml}
        </div>
      </section>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.orderNumber.replace(/^#/, "").replace(/^cc[-\s]*/i, "") || data.orderNumber)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A5 portrait;
      margin: 4mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      font-family: "Emirates", "Emirates SM", "Readex Pro", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      text-rendering: geometricPrecision;
    }
    .sheet {
      position: relative;
      width: 140mm;
      height: 202mm;
      margin: 0 auto;
      overflow: hidden;
      background: #f5f5f5;
      border: 1px solid #e5e5e5;
      page-break-after: always;
      break-after: page;
    }
    .sheet.last {
      page-break-after: auto;
      break-after: auto;
    }
    .garment-photo {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top center;
      image-rendering: -webkit-optimize-contrast;
    }
    .no-photo {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #888;
      font-size: 14px;
      background: #faf8f5;
    }
    .left-stack {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 3;
      max-width: 68%;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
    }
    .spec-box {
      background: #ffffff;
      padding: 11px 16px 13px 13px;
      border-bottom-right-radius: 6px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.14);
    }
    .spec-line {
      color: #C8102E;
      font-size: 19.5px;
      font-weight: 700;
      line-height: 1.24;
      letter-spacing: -0.01em;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .intl-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      margin-left: 8px;
      padding: 5px 13px;
      border-radius: 999px;
      border: 1.5px solid #7a5d10;
      background: linear-gradient(90deg, #8c6d17, #c8a96e, #7a5d10);
      color: #ffffff;
      font-size: 12.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      box-shadow: 0 2px 8px rgba(140, 109, 23, 0.28);
      white-space: nowrap;
    }
    .urgent-stamp {
      margin-left: 10px;
      margin-top: 6px;
      transform: rotate(-9deg);
      border: 4px solid #C8102E;
      color: #C8102E;
      background: rgba(255, 255, 255, 0.52);
      font-size: 28px;
      font-weight: 900;
      letter-spacing: 0.14em;
      padding: 5px 18px;
      border-radius: 7px;
      text-transform: uppercase;
      opacity: 0.78;
      box-shadow: 0 2px 10px rgba(200, 16, 46, 0.16);
    }
    .deadline-box {
      background: rgba(255, 255, 255, 0.94);
      border-left: 4px solid #C8102E;
      padding: 6px 12px;
      border-top-right-radius: 6px;
      border-bottom-right-radius: 6px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.14);
    }
    .deadline-label {
      color: #C8102E;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.01em;
      line-height: 1.25;
    }
    .deadline-sub {
      color: #543825;
      font-size: 11.5px;
      font-weight: 600;
      line-height: 1.25;
      margin-top: 1px;
    }
    .notes-box {
      background: #ffffff;
      padding: 9px 15px 11px 13px;
      border-top-right-radius: 6px;
      border-bottom-right-radius: 6px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.14);
    }
    .notes-label {
      color: #543825;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-bottom: 3px;
    }
    .notes-line {
      color: #C8102E;
      font-size: 18px;
      font-weight: 700;
      line-height: 1.28;
      white-space: pre-wrap;
      word-break: break-word;
    }
    @media screen {
      body {
        padding: 16px;
        background: #eae6e1;
      }
      .sheet {
        margin-bottom: 18px;
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.18);
      }
    }
    @media print {
      body {
        background: #ffffff;
        padding: 0;
      }
      .sheet {
        border: none;
        box-shadow: none;
        width: 100%;
        height: 202mm;
      }
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
}

export function openPrintableTailorOrder(data: TailorOrderPrintData): boolean {
  const html = buildTailorOrderHtml(data);
  const win = window.open("", "_blank", "width=620,height=840");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();

  const triggerPrint = () => {
    try {
      win.focus();
      win.print();
    } catch {
      // Ignore if window was closed
    }
  };

  const imgs = Array.from(win.document.images);
  if (imgs.length === 0) {
    setTimeout(triggerPrint, 250);
  } else {
    let remaining = imgs.length;
    let printed = false;
    const onDone = () => {
      remaining -= 1;
      if (remaining <= 0 && !printed) {
        printed = true;
        setTimeout(triggerPrint, 180);
      }
    };
    imgs.forEach((img) => {
      if (img.complete) {
        onDone();
      } else {
        img.addEventListener("load", onDone, { once: true });
        img.addEventListener("error", onDone, { once: true });
      }
    });
    setTimeout(() => {
      if (!printed) {
        printed = true;
        triggerPrint();
      }
    }, 3500);
  }

  return true;
}
