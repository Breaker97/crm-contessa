import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/auth/session";
import { createPresignedDownloadUrl, isR2Configured } from "@/lib/storage/r2";
import { deleteEmployeeDocument } from "@/lib/services/employee.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      { error: "Private R2 storage is not configured." },
      { status: 503 }
    );
  }

  const { id: employeeId, docId } = await context.params;
  const doc = await db.employeeDocument.findUnique({
    where: { id: docId, employeeId },
  });
  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const [previewUrl, downloadUrl] = await Promise.all([
    createPresignedDownloadUrl({ key: doc.r2Key, expiresInSeconds: 180 }),
    createPresignedDownloadUrl({
      key: doc.r2Key,
      expiresInSeconds: 180,
      downloadFileName: doc.fileName,
    }),
  ]);

  return NextResponse.json({ ok: true, previewUrl, downloadUrl });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: employeeId, docId } = await context.params;

  try {
    await deleteEmployeeDocument(employeeId, docId);
    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "employee.document_deleted",
      entity: "EmployeeDocument",
      entityId: docId,
      metadata: { employeeId },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Document not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Unable to delete document." },
      { status: 500 }
    );
  }
}
