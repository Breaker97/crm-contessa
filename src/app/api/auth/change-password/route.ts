import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z
    .string()
    .min(10, "New password must be at least 10 characters.")
    .max(128, "Password is too long."),
});

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 }
      );
    }

    const admin = await db.adminUser.findUnique({
      where: { email: session.email.toLowerCase() },
    });

    if (!admin) {
      return NextResponse.json(
        { error: "Administrator record not found in database." },
        { status: 404 }
      );
    }

    const valid = verifyPassword(parsed.data.currentPassword, admin.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    await db.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash: hashPassword(parsed.data.newPassword) },
    });

    await db.auditLog.create({
      data: {
        adminId: admin.id,
        action: "admin.password_changed",
        entity: "AdminUser",
        entityId: admin.id,
      },
    });

    return NextResponse.json({
      ok: true,
      message: "Administrator password updated successfully.",
    });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json(
      { error: "Unable to update password." },
      { status: 500 }
    );
  }
}
