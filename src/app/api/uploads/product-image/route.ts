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
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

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
        { error: "No image file provided." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported image format. Use JPG, PNG, WebP, or AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    if (isR2Configured()) {
      const key = buildStorageKey("products", safeName);
      const uploaded = await uploadBufferToR2({
        key,
        body: buffer,
        contentType: file.type,
      });

      if (uploaded.publicUrl) {
        return NextResponse.json({
          ok: true,
          url: uploaded.publicUrl,
          r2Key: uploaded.key,
        });
      }
    }

    // Local filesystem fallback when R2 public URL is not configured
    const uploadDir = path.join(process.cwd(), "public", "uploads", "products");
    await mkdir(uploadDir, { recursive: true });
    const filename = `${Date.now()}-${safeName}`;
    await writeFile(path.join(uploadDir, filename), buffer);

    return NextResponse.json({
      ok: true,
      url: `/uploads/products/${filename}`,
      r2Key: null,
    });
  } catch (err) {
    console.error("Product image upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload product image." },
      { status: 500 }
    );
  }
}
