import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getAdminSession } from "@/lib/auth/session";
import {
  buildStorageKey,
  isR2Configured,
  uploadBufferToR2,
} from "@/lib/storage/r2";

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No size guide file provided." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Allowed formats: PDF, JPG, PNG, WebP, AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File must be 10 MB or smaller." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    if (isR2Configured()) {
      const key = buildStorageKey("customers" as never, safeName);
      await uploadBufferToR2({
        key,
        body: buffer,
        contentType: file.type,
      });

      return NextResponse.json({
        ok: true,
        r2Key: key,
        url: null,
        fileName: file.name,
        mimeType: file.type,
      });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "size-guides");
    await mkdir(uploadDir, { recursive: true });
    const filename = `${Date.now()}-${safeName}`;
    await writeFile(path.join(uploadDir, filename), buffer);

    return NextResponse.json({
      ok: true,
      r2Key: null,
      url: `/uploads/size-guides/${filename}`,
      fileName: file.name,
      mimeType: file.type,
    });
  } catch (err) {
    console.error("Size guide upload error:", err);
    return NextResponse.json(
      { error: "Unable to upload size guide." },
      { status: 500 }
    );
  }
}
