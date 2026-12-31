"use client";

import * as React from "react";
import { Download, ExternalLink, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    pdfjsLib?: {
      GlobalWorkerOptions: { workerSrc: string };
      getDocument: (src: string | { url: string }) => {
        destroy?: () => Promise<void> | void;
        promise: Promise<{
          numPages: number;
          getPage: (num: number) => Promise<{
            getViewport: (opts: { scale: number }) => {
              width: number;
              height: number;
            };
            render: (opts: {
              canvasContext: CanvasRenderingContext2D;
              viewport: { width: number; height: number };
            }) => { promise: Promise<void> };
          }>;
        }>;
      };
    };
  }
}

const PDFJS_CDN =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER_CDN =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

let pdfJsPromise: Promise<NonNullable<Window["pdfjsLib"]>> | null = null;

function loadPdfJs(): Promise<NonNullable<Window["pdfjsLib"]>> {
  if (typeof window !== "undefined" && window.pdfjsLib) {
    return Promise.resolve(window.pdfjsLib);
  }
  if (pdfJsPromise) return pdfJsPromise;

  pdfJsPromise = new Promise((resolve, reject) => {
    let scriptEl: HTMLScriptElement | null = null;
    const fail = (err: Error) => {
      pdfJsPromise = null;
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
      reject(err);
    };

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PDFJS_CDN}"]`
    );
    if (existing) {
      scriptEl = existing;
      existing.addEventListener("load", () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
          resolve(window.pdfjsLib);
        } else {
          fail(new Error("pdfjsLib unavailable"));
        }
      }, { once: true });
      existing.addEventListener(
        "error",
        () => fail(new Error("Failed to load PDF viewer")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    scriptEl = script;
    script.src = PDFJS_CDN;
    script.async = true;
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
        resolve(window.pdfjsLib);
      } else {
        fail(new Error("pdfjsLib unavailable"));
      }
    };
    script.onerror = () => fail(new Error("Failed to load PDF viewer"));
    document.head.appendChild(script);
  });

  return pdfJsPromise;
}

interface MobilePdfPreviewProps {
  url: string;
  fileName: string;
  downloadUrl?: string | null;
  mode?: "thumbnail" | "full";
}

export function MobilePdfPreview({
  url,
  fileName,
  downloadUrl,
  mode = "full",
}: MobilePdfPreviewProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [pageCount, setPageCount] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    let loadingTask: { destroy?: () => Promise<void> | void } | null = null;

    async function renderPdf() {
      setStatus("loading");
      try {
        const pdfjs = await loadPdfJs();
        if (cancelled) return;
        const task = pdfjs.getDocument(url);
        loadingTask = task;
        const pdf = await task.promise;
        if (cancelled) return;

        setPageCount(pdf.numPages);
        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = "";

        const pagesToRender = mode === "thumbnail" ? 1 : pdf.numPages;
        const containerWidth = Math.max(container.clientWidth || 320, 260);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
          const page = await pdf.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const scale = (containerWidth / baseViewport.width) * dpr;
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = "100%";
          canvas.style.height = "auto";
          canvas.className =
            mode === "thumbnail"
              ? "block w-full object-cover object-top"
              : "block w-full rounded-lg border border-border bg-white shadow-xs";

          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          await page.render({ canvasContext: ctx, viewport }).promise;
          if (cancelled) return;
          container.appendChild(canvas);
        }

        setStatus("ready");
      } catch {
        if (loadingTask?.destroy) {
          Promise.resolve(loadingTask.destroy()).catch(() => {});
          loadingTask = null;
        }
        if (!cancelled) setStatus("error");
      }
    }

    renderPdf();
    return () => {
      cancelled = true;
      if (loadingTask?.destroy) {
        Promise.resolve(loadingTask.destroy()).catch(() => {});
        loadingTask = null;
      }
    };
  }, [url, mode]);

  if (mode === "thumbnail") {
    return (
      <div className="relative h-full w-full overflow-hidden bg-white">
        <div ref={containerRef} className="h-full w-full overflow-hidden" />
        {status === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#FAF8F5]">
            <Loader2 className="size-5 animate-spin text-[#b59260]" />
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex items-center gap-3 bg-gradient-to-br from-[#FFF8F5] via-white to-[#F5ECE9] px-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
              <FileText className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-block rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                PDF Document
              </span>
              <p className="mt-1 truncate text-xs font-medium text-foreground">
                {fileName}
              </p>
            </div>
          </div>
        )}
        <span className="absolute top-2.5 left-2.5 z-10 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs">
          PDF{pageCount > 1 ? ` · ${pageCount}p` : ""}
        </span>
      </div>
    );
  }

  return (
    <div className="w-full max-h-[72vh] overflow-y-auto bg-[#F5F2ED] p-2.5">
      {status === "loading" && (
        <div className="flex flex-col items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
          <Loader2 className="size-6 animate-spin text-[#b59260]" />
          <span>Rendering PDF preview...</span>
        </div>
      )}
      <div
        ref={containerRef}
        className={status === "error" ? "hidden" : "space-y-3"}
      />
      {status === "error" && (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-5 py-8 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <FileText className="size-7" />
          </div>
          <p className="text-xs font-semibold text-foreground break-all">
            {fileName}
          </p>
          <p className="text-xs text-muted-foreground">
            Inline preview blocked by browser. Open full-screen below:
          </p>
          <div className="grid w-full grid-cols-2 gap-2">
            {downloadUrl && (
              <Button asChild size="sm" variant="outline" className="h-10">
                <a href={downloadUrl}>
                  <Download className="size-4" />
                  <span>Download</span>
                </a>
              </Button>
            )}
            <Button
              asChild
              size="sm"
              className="h-10 bg-[#543825] text-white hover:bg-[#6E4F3A]"
            >
              <a href={url} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" />
                <span>Open PDF</span>
              </a>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
