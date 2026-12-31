"use client";

import * as React from "react";
import {
  ClipboardPaste,
  FileText,
  Loader2,
  Shield,
  Upload,
  UploadCloud,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { ErrorMessage } from "@/components/crm/form-field";
import { formatEmiratesId } from "@/lib/utils";

const TITLE_PRESETS = [
  "Employee Photo",
  "Passport",
  "Emirates ID",
  "Emirates ID (Front & Back)",
  "UAE Residence Visa",
  "Labour Contract",
  "Medical Insurance",
] as const;

const DEFAULT_TITLE_BY_TYPE: Record<string, string> = {
  PHOTO: "Employee Photo",
  PASSPORT: "Passport",
  EMIRATES_ID: "Emirates ID",
  VISA: "UAE Residence Visa",
  LABOUR_CONTRACT: "Labour Contract",
  MEDICAL_INSURANCE: "Medical Insurance",
};

const IMAGE_COMPRESSION_THRESHOLD_BYTES = 2 * 1024 * 1024;
const COMPRESSIBLE_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

/**
 * Compress large raster images client-side before upload so phone photos
 * stay under hosting request-body limits (e.g., AWS Amplify SSR ~4.5-6 MB).
 */
async function compressLargeImageIfNeeded(input: File): Promise<File> {
  if (
    input.size <= IMAGE_COMPRESSION_THRESHOLD_BYTES ||
    !COMPRESSIBLE_IMAGE_TYPES.has(input.type)
  ) {
    return input;
  }

  try {
    const objectUrl = URL.createObjectURL(input);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Image decode failed"));
        image.src = objectUrl;
      });

      const maxDim = 2000;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return input;

      ctx.drawImage(img, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.85)
      );
      if (!blob || blob.size >= input.size) return input;

      const baseName = input.name.replace(/\.[^.]+$/, "") || "document";
      return new File([blob], `${baseName}.jpg`, {
        type: "image/jpeg",
        lastModified: Date.now(),
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return input;
  }
}

interface EmployeeDocumentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  onSuccess: () => void;
  replaceTarget?: {
    id: string;
    documentType: string;
    title: string;
    documentNumber: string | null;
  } | null;
}

export function EmployeeDocumentSheet({
  open,
  onOpenChange,
  employeeId,
  onSuccess,
  replaceTarget,
}: EmployeeDocumentSheetProps) {
  const { toast } = useToast();
  const [documentType, setDocumentType] = React.useState(
    replaceTarget?.documentType ?? "PASSPORT"
  );
  const initialTitle =
    replaceTarget?.title ?? DEFAULT_TITLE_BY_TYPE["PASSPORT"] ?? "Passport";
  const isPreset = (t: string) =>
    (TITLE_PRESETS as readonly string[]).includes(t);

  const [titleChoice, setTitleChoice] = React.useState(
    isPreset(initialTitle) ? initialTitle : "__CUSTOM__"
  );
  const [customTitle, setCustomTitle] = React.useState(
    isPreset(initialTitle) ? "" : initialTitle
  );
  const [documentNumber, setDocumentNumber] = React.useState(
    replaceTarget?.documentNumber ?? ""
  );
  const [issuedAt, setIssuedAt] = React.useState("");
  const [expiresAt, setExpiresAt] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = React.useState<string | null>(
    null
  );
  const [dragActive, setDragActive] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function selectFile(nextFile: File | null) {
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
    }
    setFile(nextFile);
    if (nextFile && nextFile.type.startsWith("image/")) {
      setFilePreviewUrl(URL.createObjectURL(nextFile));
    } else {
      setFilePreviewUrl(null);
    }
    setError(null);
  }

  function handlePasteEvent(e: React.ClipboardEvent) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.kind === "file") {
        const pasted = item.getAsFile();
        if (pasted) {
          e.preventDefault();
          const namedFile =
            pasted.name && pasted.name !== "image.png"
              ? pasted
              : new File([pasted], `pasted-${Date.now()}.png`, {
                  type: pasted.type || "image/png",
                });
          selectFile(namedFile);
          toast({
            tone: "success",
            title: "File Pasted",
            description: `${namedFile.name} ready to upload.`,
          });
          return;
        }
      }
    }
  }

  async function handlePasteClick() {
    try {
      if (!navigator.clipboard?.read) {
        toast({
          tone: "info",
          title: "Press Ctrl+V",
          description: "Press Ctrl+V anywhere in this window to paste your image or file.",
        });
        return;
      }
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const imageType = item.types.find(
          (t) => t.startsWith("image/") || t === "application/pdf"
        );
        if (imageType) {
          const blob = await item.getType(imageType);
          const ext = imageType.split("/")[1] || "png";
          const pastedFile = new File(
            [blob],
            `pasted-${Date.now()}.${ext}`,
            { type: imageType }
          );
          selectFile(pastedFile);
          toast({
            tone: "success",
            title: "Pasted from Clipboard",
            description: `${pastedFile.name} ready to upload.`,
          });
          return;
        }
      }
      toast({
        tone: "info",
        title: "No Image Found",
        description: "Copy an image or screenshot first, then click Paste or press Ctrl+V.",
      });
    } catch {
      toast({
        tone: "info",
        title: "Press Ctrl+V",
        description: "Press Ctrl+V to paste your copied image or file.",
      });
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const nextType = replaceTarget?.documentType ?? "PASSPORT";
      const nextTitle =
        replaceTarget?.title ?? DEFAULT_TITLE_BY_TYPE[nextType] ?? "Passport";
      setDocumentType(nextType);
      if (isPreset(nextTitle)) {
        setTitleChoice(nextTitle);
        setCustomTitle("");
      } else {
        setTitleChoice("__CUSTOM__");
        setCustomTitle(nextTitle);
      }
      const nextNum = replaceTarget?.documentNumber ?? "";
      setDocumentNumber(
        nextType === "EMIRATES_ID" ? formatEmiratesId(nextNum) : nextNum
      );
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  const resolvedTitle =
    titleChoice === "__CUSTOM__" ? customTitle.trim() : titleChoice;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select a file to upload.");
      return;
    }
    if (!resolvedTitle) {
      setError("Please select or enter a document title.");
      return;
    }

    setError(null);
    setUploading(true);

    try {
      const uploadFile = await compressLargeImageIfNeeded(file);

      async function readErrorResponse(res: Response) {
        const raw = await res.text();
        let data: { error?: string } | null = null;
        if (raw) {
          try {
            data = JSON.parse(raw) as { error?: string };
          } catch {
            data = null;
          }
        }
        if (res.status === 413) {
          return "Upload too large (HTTP 413). Please use a smaller file.";
        }
        return data?.error ?? `Upload failed (HTTP ${res.status}).`;
      }

      // 1. Try direct-to-storage presigned PUT first to bypass CDN/WAF body limits.
      let uploadedViaPresign = false;
      const presignRes = await fetch(
        `/api/employees/${employeeId}/documents/presign`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: uploadFile.name,
            mimeType: uploadFile.type,
            fileSize: uploadFile.size,
            documentType,
          }),
        }
      );

      if (presignRes.ok) {
        const { uploadUrl, r2Key } = (await presignRes.json()) as {
          uploadUrl: string;
          r2Key: string;
        };

        try {
          const putRes = await fetch(uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": uploadFile.type },
            body: uploadFile,
          });

          if (putRes.ok) {
            const completeRes = await fetch(
              `/api/employees/${employeeId}/documents`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  r2Key,
                  fileName: uploadFile.name,
                  mimeType: uploadFile.type,
                  fileSize: uploadFile.size,
                  documentType,
                  title: resolvedTitle,
                  documentNumber,
                  issuedAt,
                  expiresAt,
                  notes,
                  replaceDocumentId: replaceTarget?.id ?? null,
                }),
              }
            );

            if (!completeRes.ok) {
              setError(await readErrorResponse(completeRes));
              return;
            }
            uploadedViaPresign = true;
          }
        } catch {
          // CORS or network error on direct PUT: fall back to server multipart upload below.
        }
      } else if (presignRes.status === 401 || presignRes.status === 503) {
        setError(await readErrorResponse(presignRes));
        return;
      }

      // 2. Fallback to multipart upload through the API route if presigned PUT was unavailable.
      if (!uploadedViaPresign) {
        const fd = new FormData();
        fd.append("file", uploadFile);
        fd.append("documentType", documentType);
        fd.append("title", resolvedTitle);
        fd.append("documentNumber", documentNumber);
        fd.append("issuedAt", issuedAt);
        fd.append("expiresAt", expiresAt);
        fd.append("notes", notes);
        if (replaceTarget?.id) {
          fd.append("replaceDocumentId", replaceTarget.id);
        }

        const res = await fetch(`/api/employees/${employeeId}/documents`, {
          method: "POST",
          body: fd,
        });

        if (!res.ok) {
          setError(await readErrorResponse(res));
          return;
        }
      }

      toast({
        tone: "success",
        title: replaceTarget ? "Document Replaced" : "Document Uploaded",
        description: "Stored securely in Private Secure Vault.",
      });
      setFile(null);
      setCustomTitle("");
      setDocumentNumber("");
      setIssuedAt("");
      setExpiresAt("");
      setNotes("");
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while uploading to Private Secure Vault.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="bottom" className="md:max-w-md">
        <SheetHeader className="border-b border-border pb-3.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-brand-gold-deep">
              <Shield className="size-4" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-base sm:text-lg leading-tight">
                {replaceTarget
                  ? `Replace ${replaceTarget.title}`
                  : "Upload Document"}
              </SheetTitle>
              <SheetDescription className="text-xs sm:text-sm mt-0.5">
                Attach passport, Emirates ID, visa, contract, or photo.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          onPaste={handlePasteEvent}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <ErrorMessage message={error} />

            <div className="space-y-1.5">
              <Label htmlFor="doc-type">Document Type</Label>
              <Select
                id="doc-type"
                value={documentType}
                disabled={Boolean(replaceTarget)}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setDocumentType(nextType);
                  if (!replaceTarget) {
                    const mapped = DEFAULT_TITLE_BY_TYPE[nextType];
                    setTitleChoice(mapped ?? "__CUSTOM__");
                    if (nextType === "EMIRATES_ID") {
                      setDocumentNumber((prev) => formatEmiratesId(prev));
                    }
                  }
                }}
              >
                <option value="PHOTO">Employee Photo</option>
                <option value="PASSPORT">Passport</option>
                <option value="EMIRATES_ID">Emirates ID</option>
                <option value="VISA">Residence Visa</option>
                <option value="LABOUR_CONTRACT">Labour Contract</option>
                <option value="MEDICAL_INSURANCE">Medical Insurance</option>
                <option value="OTHER">Other Document</option>
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="doc-title">Title *</Label>
                <Select
                  id="doc-title"
                  value={titleChoice}
                  onChange={(e) => setTitleChoice(e.target.value)}
                >
                  {TITLE_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                  <option value="__CUSTOM__">Custom Title...</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doc-num">
                  {documentType === "EMIRATES_ID"
                    ? "Emirates ID #"
                    : "Document #"}
                </Label>
                <Input
                  id="doc-num"
                  placeholder={
                    documentType === "EMIRATES_ID"
                      ? "784-1990-1234567-1"
                      : "Document number"
                  }
                  maxLength={documentType === "EMIRATES_ID" ? 18 : undefined}
                  className={
                    documentType === "EMIRATES_ID" ? "font-mono" : undefined
                  }
                  value={documentNumber}
                  onChange={(e) =>
                    setDocumentNumber(
                      documentType === "EMIRATES_ID"
                        ? formatEmiratesId(e.target.value)
                        : e.target.value
                    )
                  }
                />
              </div>
            </div>

            {titleChoice === "__CUSTOM__" && (
              <div className="space-y-1.5">
                <Label htmlFor="doc-custom-title">Custom Title *</Label>
                <Input
                  id="doc-custom-title"
                  required
                  placeholder="e.g. UAE Visa 2026"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="doc-iss">Issue Date</Label>
                <DateInput
                  id="doc-iss"
                  value={issuedAt}
                  onChange={setIssuedAt}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doc-exp">Expiry Date</Label>
                <DateInput
                  id="doc-exp"
                  value={expiresAt}
                  onChange={setExpiresAt}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="doc-file" className="text-xs sm:text-sm">
                  <span className="sm:hidden">File (max 25 MB) *</span>
                  <span className="hidden sm:inline">
                    File (PDF, JPG, PNG, WebP · max 25 MB) *
                  </span>
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handlePasteClick}
                  disabled={uploading}
                  className="h-7 shrink-0 px-2.5 text-[11px]"
                >
                  <ClipboardPaste className="size-3" />
                  <span className="sm:hidden">Paste</span>
                  <span className="hidden sm:inline">Paste (Ctrl+V)</span>
                </Button>
              </div>

              <input
                ref={fileInputRef}
                id="doc-file"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
              />

              {uploading ? (
                <div className="rounded-2xl border border-brand-gold/50 bg-accent/40 p-5 text-center space-y-3">
                  <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-brand-gold/15 text-brand-gold-deep animate-bounce">
                    <UploadCloud className="size-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      Uploading to Private Secure Vault...
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Encrypting &amp; saving {file?.name}
                    </p>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-brand-gold to-brand-gold-deep" />
                  </div>
                </div>
              ) : file ? (
                <div className="flex items-center gap-3 rounded-2xl border border-brand-gold/40 bg-accent/25 p-3">
                  {filePreviewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={filePreviewUrl}
                      alt={file.name}
                      className="size-14 rounded-xl object-cover border border-border shrink-0"
                    />
                  ) : (
                    <div className="flex size-14 items-center justify-center rounded-xl border border-border bg-card shrink-0">
                      <FileText className="size-6 text-brand-gold-deep" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {file.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {(file.size / 1024).toFixed(1)} KB · Ready to upload
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => selectFile(null)}
                    className="size-8 shrink-0"
                    title="Remove file"
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const dropped = e.dataTransfer.files?.[0] ?? null;
                    if (dropped) selectFile(dropped);
                  }}
                  className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
                    dragActive
                      ? "border-brand-gold-deep bg-accent/50"
                      : "border-border bg-secondary/20 hover:border-brand-gold/60 hover:bg-secondary/40"
                  }`}
                >
                  <div className="flex size-10 items-center justify-center rounded-xl bg-card border border-border text-brand-gold-deep shadow-2xs">
                    <UploadCloud className="size-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      <span className="sm:hidden">Tap to upload a photo or PDF</span>
                      <span className="hidden sm:inline">
                        Click to browse, drag &amp; drop, or press Ctrl+V to paste
                      </span>
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      PDF, JPG, PNG, WebP up to 25 MB
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-notes">Notes</Label>
              <Input
                id="doc-notes"
                placeholder="Optional note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={uploading}>
              {uploading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              <span>{uploading ? "Uploading..." : "Upload Document"}</span>
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
