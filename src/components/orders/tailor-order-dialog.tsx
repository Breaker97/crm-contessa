"use client";

import * as React from "react";
import { Printer, Scissors } from "lucide-react";
import {
  isFeeLineItem,
  openPrintableTailorOrder,
  shortenModelName,
  type TailorOrderSheetItem,
} from "@/lib/export-tailor-order";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

interface OrderItemSource {
  id: string;
  imageUrl?: string | null;
  titleSnapshot: string;
  sizeSnapshot: string | null;
  colorSnapshot: string | null;
  quantity: number;
  properties?: { name: string; value: string }[];
}

function extractMeasurementsAndNotes(
  props: { name: string; value: string }[] | undefined,
  rawNotes: string | null
) {
  let sleeve = "";
  let bust = "";
  let hip = "";
  let armhole = "";
  let shoulder = "";
  let length = "";
  const extraLines: string[] = [];

  const applyPair = (keyRaw: string, valRaw: string): boolean => {
    const k = keyRaw.trim().toLowerCase();
    const v = valRaw.trim();
    if (!v) return true;
    if (k === "length" || k === "abaya length" || k === "len") {
      if (!length) length = v;
      return true;
    }
    if (k === "sleeve" || k === "sleeve length" || k === "sleeves") {
      if (!sleeve) sleeve = v;
      return true;
    }
    if (k === "bust" || k === "chest") {
      if (!bust) bust = v;
      return true;
    }
    if (k === "hip" || k === "hips") {
      if (!hip) hip = v;
      return true;
    }
    if (k === "armhole" || k === "arm hole" || k === "arm") {
      if (!armhole) armhole = v;
      return true;
    }
    if (k === "shoulder" || k === "shoulders") {
      if (!shoulder) shoulder = v;
      return true;
    }
    return false;
  };

  for (const p of props ?? []) {
    if (!applyPair(p.name, p.value)) {
      const line = `${p.name}: ${p.value}`;
      if (!extraLines.includes(line)) extraLines.push(line);
    }
  }

  for (const rawLine of (rawNotes ?? "").split(/\r?\n/)) {
    const line = rawLine
      .trim()
      .replace(/^notes[_\s&]*suggestions\s*:\s*/i, "")
      .replace(/^order\s*notes?\s*:\s*/i, "");
    if (!line) continue;
    const match = line.match(/^([a-zA-Z\s]+?)\s*[:=]\s*(.+)$/);
    if (match && applyPair(match[1], match[2])) {
      continue;
    }
    if (!extraLines.includes(line)) extraLines.push(line);
  }

  return {
    sleeve,
    bust,
    hip,
    armhole,
    shoulder,
    length,
    customText: extraLines.join("\n"),
  };
}

interface TailorOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderNumber: string;
  orderedAt: string;
  expectedDeliveryDate?: string | null;
  isUrgent: boolean;
  internationalCountry?: string | null;
  customLabel: string | null;
  tailoringNotes: string | null;
  items: OrderItemSource[];
}

function getPreviewDeadline(expectedDeliveryDate?: string | null): {
  dateText: string;
  statusText: string;
} | null {
  if (!expectedDeliveryDate) return null;
  const due = new Date(expectedDeliveryDate);
  if (Number.isNaN(due.getTime())) return null;
  const dateText = formatPreviewDotDate(expectedDeliveryDate);
  const nowParts = new Intl.DateTimeFormat("en-CA", {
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
    Number(nowParts.find((p) => p.type === "year")?.value ?? 2026),
    Number(nowParts.find((p) => p.type === "month")?.value ?? 1) - 1,
    Number(nowParts.find((p) => p.type === "day")?.value ?? 1)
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

function formatPreviewDotDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(d);
  return `${parts.find((p) => p.type === "day")?.value ?? "01"}.${
    parts.find((p) => p.type === "month")?.value ?? "01"
  }.${parts.find((p) => p.type === "year")?.value ?? "2026"}`;
}

export function TailorOrderDialog({
  open,
  onOpenChange,
  orderNumber,
  orderedAt,
  expectedDeliveryDate,
  isUrgent,
  internationalCountry,
  customLabel,
  tailoringNotes,
  items,
}: TailorOrderDialogProps) {
  const { toast } = useToast();

  const buildInitialItems = React.useCallback((): TailorOrderSheetItem[] => {
    const garmentItems = items.filter((it) => !isFeeLineItem(it.titleSnapshot));
    const sourceItems = garmentItems.length > 0 ? garmentItems : items;
    return sourceItems.map((it) => {
      const parsed = extractMeasurementsAndNotes(it.properties, tailoringNotes);
      return {
        title: shortenModelName(it.titleSnapshot),
        imageUrl: it.imageUrl ?? null,
        color: it.colorSnapshot ?? "",
        size: it.sizeSnapshot ?? "",
        quantity: it.quantity,
        sleeve: parsed.sleeve,
        bust: parsed.bust,
        hip: parsed.hip,
        armhole: parsed.armhole,
        shoulder: parsed.shoulder,
        length: parsed.length,
        customText: parsed.customText,
      };
    });
  }, [items, tailoringNotes]);

  const [prevOpen, setPrevOpen] = React.useState(open);
  const [draftItems, setDraftItems] = React.useState<TailorOrderSheetItem[]>(
    () => buildInitialItems()
  );
  const [showUrgent, setShowUrgent] = React.useState<boolean>(
    () => isUrgent || Boolean(customLabel?.toLowerCase().includes("urgent"))
  );

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setDraftItems(buildInitialItems());
      setShowUrgent(
        isUrgent || Boolean(customLabel?.toLowerCase().includes("urgent"))
      );
    }
  }

  function updateItem(
    index: number,
    patch: Partial<TailorOrderSheetItem>
  ) {
    setDraftItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, ...patch } : it))
    );
  }

  function handlePrint() {
    const ok = openPrintableTailorOrder({
      orderNumber,
      orderedAt,
      expectedDeliveryDate,
      isUrgent: showUrgent,
      internationalCountry: internationalCountry || null,
      items: draftItems,
    });
    if (!ok) {
      toast({
        tone: "error",
        title: "Popup Blocked",
        description: "Please allow popups for this site to print the A5 tailor order.",
      });
      return;
    }
    onOpenChange(false);
  }

  const dateText = formatPreviewDotDate(orderedAt);
  const deadline = getPreviewDeadline(expectedDeliveryDate);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="border-b border-border pb-3 pr-8">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Scissors className="size-4 text-[#543825]" />
            <span>Print Tailor Order (A5)</span>
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Customize short model name, measurements, and custom instructions before printing.
          </p>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-rose-800">
                Show URGENT Stamp
              </p>
              <p className="text-[11px] text-rose-700/80">
                Adds a bold red angled URGENT stamp on the A5 sheet.
              </p>
            </div>
            <input
              type="checkbox"
              checked={showUrgent}
              onChange={(e) => setShowUrgent(e.target.checked)}
              className="size-4 accent-rose-600"
            />
          </label>

          {draftItems.map((it, idx) => (
            <div
              key={`${idx}-${items[idx]?.id ?? idx}`}
              className="space-y-3 rounded-xl border border-[#D4C3BB] bg-[#FAF2EE]/40 p-3"
            >
              <div className="flex items-center gap-3">
                {it.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={it.imageUrl}
                    alt={it.title}
                    className="h-14 w-11 rounded-lg border border-border object-cover object-top shrink-0"
                  />
                ) : (
                  <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-[10px] text-muted-foreground">
                    No Img
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#543825]">
                    Page {idx + 1} of {draftItems.length}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {items[idx]?.titleSnapshot}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-3">
                  <Label className="text-[11px]">Short Model Name</Label>
                  <Input
                    value={it.title}
                    onChange={(e) => updateItem(idx, { title: e.target.value })}
                    placeholder="e.g. Leila"
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Color</Label>
                  <Input
                    value={it.color}
                    onChange={(e) => updateItem(idx, { color: e.target.value })}
                    placeholder="Navy Blue"
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-[11px]">Size</Label>
                  <Input
                    value={it.size}
                    onChange={(e) => updateItem(idx, { size: e.target.value })}
                    placeholder="Medium"
                    className="h-9 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Sleeve</Label>
                  <Input
                    value={it.sleeve}
                    onChange={(e) => updateItem(idx, { sleeve: e.target.value })}
                    placeholder=""
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Bust</Label>
                  <Input
                    value={it.bust}
                    onChange={(e) => updateItem(idx, { bust: e.target.value })}
                    placeholder=""
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Hip</Label>
                  <Input
                    value={it.hip}
                    onChange={(e) => updateItem(idx, { hip: e.target.value })}
                    placeholder=""
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Armhole</Label>
                  <Input
                    value={it.armhole}
                    onChange={(e) =>
                      updateItem(idx, { armhole: e.target.value })
                    }
                    placeholder=""
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Shoulder</Label>
                  <Input
                    value={it.shoulder}
                    onChange={(e) =>
                      updateItem(idx, { shoulder: e.target.value })
                    }
                    placeholder=""
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Length</Label>
                  <Input
                    value={it.length}
                    onChange={(e) => updateItem(idx, { length: e.target.value })}
                    placeholder=""
                    className="h-9 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">Custom Text / Instructions</Label>
                <textarea
                  rows={2}
                  value={it.customText}
                  onChange={(e) =>
                    updateItem(idx, { customText: e.target.value })
                  }
                  placeholder="e.g. with buttons"
                  className="w-full rounded-lg border border-input bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              {/* Compact White & Red Live Preview */}
              <div className="space-y-2.5 rounded-lg border border-border bg-white p-3 shadow-2xs">
                <div className="space-y-0.5 text-[12px] font-extrabold leading-tight text-[#C8102E]">
                  <p>Date : {dateText}</p>
                  <p>Order : {orderNumber}</p>
                  <p>Model : {it.title || "—"}</p>
                  {it.color.trim() && <p>Color : {it.color.trim()}</p>}
                  {it.size.trim() && <p>Size : {it.size.trim()}</p>}
                  {it.sleeve.trim() && <p>Sleeve : {it.sleeve.trim()}</p>}
                  {it.bust.trim() && <p>Bust : {it.bust.trim()}</p>}
                  {it.hip.trim() && <p>Hip : {it.hip.trim()}</p>}
                  {it.armhole.trim() && <p>Armhole : {it.armhole.trim()}</p>}
                  {it.shoulder.trim() && <p>Shoulder : {it.shoulder.trim()}</p>}
                  {it.length.trim() && <p>Length : {it.length.trim()}</p>}
                </div>

                {internationalCountry && (
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#7a5d10]/30 bg-gradient-to-r from-[#8c6d17] via-[#c8a96e] to-[#7a5d10] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      ✈ International · {internationalCountry}
                    </span>
                  </div>
                )}

                {it.customText
                  .split(/\r?\n/)
                  .map((l) => l.trim())
                  .filter(Boolean).length > 0 && (
                  <div className="border-t border-border/70 pt-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#543825]">
                      Notes
                    </p>
                    <div className="mt-0.5 space-y-0.5 text-[12px] font-extrabold leading-tight text-[#C8102E]">
                      {it.customText
                        .split(/\r?\n/)
                        .map((l) => l.trim())
                        .filter(Boolean)
                        .map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                    </div>
                  </div>
                )}

                {showUrgent && (
                  <div className="pt-1">
                    <span className="inline-block rotate-[-8deg] rounded border-[3px] border-[#C8102E] bg-white/60 px-3 py-0.5 text-base font-black uppercase tracking-[0.12em] text-[#C8102E] opacity-80">
                      URGENT
                    </span>
                  </div>
                )}

                {deadline && (
                  <div className="border-l-4 border-[#C8102E] bg-[#FAF8F5] px-2.5 py-1.5 rounded-r">
                    <p className="text-[11px] font-extrabold text-[#C8102E]">
                      Ready Before {deadline.dateText}
                    </p>
                    <p className="text-[10px] font-semibold text-[#543825]">
                      {deadline.statusText} · Finish before delivery date
                    </p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="flex-1 sm:flex-none"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handlePrint}
            className="flex-1 bg-[#543825] text-white hover:bg-[#6E4F3A] sm:flex-none"
          >
            <Printer className="size-4" />
            <span>Print A5 Tailor Order</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
