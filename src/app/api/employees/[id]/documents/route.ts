import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { employeeDocumentMetaSchema } from "@/lib/validation/employee";
import {
  buildEmployeeStorageKey,
  isR2Configured,
  uploadBufferToR2,
} from "@/lib/storage/r2";
import { saveEmployeeDocumentRecord } from "@/lib/services/employee.service";
import { recordAuditLog } from "@/lib/services/audit.service";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      {
        error:
          "Private Cloudflare R2 storage is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME in .env.",
      },
      { status: 503 }
    );
  }

  const { id: employeeId } = await context.params;
  const contentType = request.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      const r2Key = typeof body.r2Key === "string" ? body.r2Key.trim() : "";
      const fileName =
        typeof body.fileName === "string" ? body.fileName.trim() : "";
      const mimeType =
        typeof body.mimeType === "string" ? body.mimeType.trim() : "";
      const fileSize =
        typeof body.fileSize === "number" ? body.fileSize : Number(body.fileSize);

      if (!r2Key.startsWith(`employees/${employeeId}/`)) {
        return NextResponse.json(
          { error: "Invalid storage key for employee." },
          { status: 400 }
        );
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return NextResponse.json(
          {
            error:
              "Unsupported file type. Allowed formats: PDF, JPG, PNG, WebP, AVIF.",
          },
          { status: 400 }
        );
      }

      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "File size must be 10 MB or smaller." },
          { status: 400 }
        );
      }

      const parsedMeta = employeeDocumentMetaSchema.safeParse({
        documentType: body.documentType,
        title: body.title,
        documentNumber: body.documentNumber ?? "",
        issuedAt: body.issuedAt ?? "",
        expiresAt: body.expiresAt ?? "",
        notes: body.notes ?? "",
        replaceDocumentId: body.replaceDocumentId || null,
      });

      if (!parsedMeta.success) {
        return NextResponse.json(
          {
            error:
              parsedMeta.error.issues[0]?.message ?? "Invalid document metadata.",
          },
          { status: 400 }
        );
      }

      const document = await saveEmployeeDocumentRecord({
        employeeId,
        documentType: parsedMeta.data.documentType,
        title: parsedMeta.data.title,
        documentNumber: parsedMeta.data.documentNumber,
        r2Key,
        fileName: fileName || "document",
        mimeType,
        fileSize,
        issuedAt: parsedMeta.data.issuedAt,
        expiresAt: parsedMeta.data.expiresAt,
        notes: parsedMeta.data.notes,
        replaceDocumentId: parsedMeta.data.replaceDocumentId,
      });

      await recordAuditLog({
        adminId: session.sub !== "env-admin" ? session.sub : null,
        action: parsedMeta.data.replaceDocumentId
          ? "employee.document_replaced"
          : "employee.document_uploaded",
        entity: "EmployeeDocument",
        entityId: document.id,
        metadata: {
          employeeId,
          documentType: document.documentType,
          r2Key,
        },
      });

      return NextResponse.json({ ok: true, document }, { status: 201 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a document or photo file." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Allowed formats: PDF, JPG, PNG, WebP, AVIF.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File size must be 10 MB or smaller." },
        { status: 400 }
      );
    }

    const parsedMeta = employeeDocumentMetaSchema.safeParse({
      documentType: formData.get("documentType"),
      title: formData.get("title"),
      documentNumber: formData.get("documentNumber") ?? "",
      issuedAt: formData.get("issuedAt") ?? "",
      expiresAt: formData.get("expiresAt") ?? "",
      notes: formData.get("notes") ?? "",
      replaceDocumentId: formData.get("replaceDocumentId") || null,
    });

    if (!parsedMeta.success) {
      return NextResponse.json(
        {
          error:
            parsedMeta.error.issues[0]?.message ?? "Invalid document metadata.",
        },
        { status: 400 }
      );
    }

    // Stream directly from memory buffer to private R2 (no temporary local files)
    const buffer = Buffer.from(await file.arrayBuffer());
    const subFolder = parsedMeta.data.documentType.toLowerCase();
    const r2Key = buildEmployeeStorageKey(employeeId, subFolder, file.name);

    await uploadBufferToR2({
      key: r2Key,
      body: buffer,
      contentType: file.type,
    });

    const document = await saveEmployeeDocumentRecord({
      employeeId,
      documentType: parsedMeta.data.documentType,
      title: parsedMeta.data.title,
      documentNumber: parsedMeta.data.documentNumber,
      r2Key,
      fileName: file.name,
      mimeType: file.type,
      fileSize: file.size,
      issuedAt: parsedMeta.data.issuedAt,
      expiresAt: parsedMeta.data.expiresAt,
      notes: parsedMeta.data.notes,
      replaceDocumentId: parsedMeta.data.replaceDocumentId,
    });

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: parsedMeta.data.replaceDocumentId
        ? "employee.document_replaced"
        : "employee.document_uploaded",
      entity: "EmployeeDocument",
      entityId: document.id,
      metadata: {
        employeeId,
        documentType: document.documentType,
        r2Key,
      },
    });

    return NextResponse.json({ ok: true, document }, { status: 201 });
  } catch (err) {
    console.error("POST /api/employees/[id]/documents error:", err);
    return NextResponse.json(
      { error: "Unable to upload document to private R2 storage." },
      { status: 500 }
    );
  }
}
