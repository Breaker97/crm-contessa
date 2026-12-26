import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import {
  buildEmployeeStorageKey,
  createPresignedUploadUrl,
  isR2Configured,
} from "@/lib/storage/r2";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const presignSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1),
  fileSize: z.number().int().positive().max(MAX_FILE_BYTES),
  documentType: z.enum([
    "PHOTO",
    "PASSPORT",
    "EMIRATES_ID",
    "VISA",
    "LABOUR_CONTRACT",
    "MEDICAL_INSURANCE",
    "OTHER",
  ]),
});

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

  try {
    const body = await request.json();
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid upload request.",
        },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(parsed.data.mimeType)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Allowed formats: PDF, JPG, PNG, WebP, AVIF.",
        },
        { status: 400 }
      );
    }

    const subFolder = parsed.data.documentType.toLowerCase();
    const r2Key = buildEmployeeStorageKey(
      employeeId,
      subFolder,
      parsed.data.fileName
    );
    const uploadUrl = await createPresignedUploadUrl({
      key: r2Key,
      contentType: parsed.data.mimeType,
      expiresInSeconds: 300,
    });

    return NextResponse.json({ uploadUrl, r2Key });
  } catch (err) {
    console.error("POST /api/employees/[id]/documents/presign error:", err);
    return NextResponse.json(
      { error: "Unable to initialize secure upload." },
      { status: 500 }
    );
  }
}
