import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import { createPresignedUploadUrl, isR2Configured } from "@/lib/storage/r2";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "text/plain",
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const presignSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1),
  fileSize: z.number().int().positive().max(MAX_FILE_BYTES),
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
      { error: "Private storage is not configured." },
      { status: 503 }
    );
  }

  const { id: orderId } = await context.params;

  try {
    const body = await request.json();
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid file request." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(parsed.data.mimeType)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Allowed: JPG, PNG, WebP, AVIF, PDF, TXT.",
        },
        { status: 400 }
      );
    }

    const sanitized = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const r2Key = `orders/${orderId}/timeline/${Date.now()}-${sanitized}`;
    const uploadUrl = await createPresignedUploadUrl({
      key: r2Key,
      contentType: parsed.data.mimeType,
      expiresInSeconds: 300,
    });

    return NextResponse.json({ uploadUrl, r2Key });
  } catch (err) {
    console.error("POST /api/orders/[id]/timeline/presign error:", err);
    return NextResponse.json(
      { error: "Unable to initialize attachment upload." },
      { status: 500 }
    );
  }
}
