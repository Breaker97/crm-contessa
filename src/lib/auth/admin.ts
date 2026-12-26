import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import type { AdminSessionPayload } from "@/lib/auth/session";

export type AuthResult =
  | { ok: true; admin: AdminSessionPayload; source: "database" | "env" }
  | { ok: false; error: string };

/**
 * Authenticates the single administrator account.
 * 1. Queries PostgreSQL AdminUser.
 * 2. If AdminUser table is empty, bootstraps the initial admin from env credentials.
 * 3. If PostgreSQL is unavailable in local dev and ALLOW_ENV_ADMIN_FALLBACK=true,
 *    falls back to env credentials so the UI foundation can be verified without a DB.
 */
export async function authenticateAdmin(
  emailInput: string,
  passwordInput: string,
  ipAddress?: string
): Promise<AuthResult> {
  const env = getEnv();
  const normalizedEmail = emailInput.trim().toLowerCase();

  try {
    const adminCount = await db.adminUser.count();

    if (adminCount === 0) {
      const envEmail = env.ADMIN_EMAIL.toLowerCase();
      if (
        normalizedEmail === envEmail &&
        passwordInput === env.ADMIN_PASSWORD
      ) {
        const created = await db.adminUser.create({
          data: {
            email: envEmail,
            name: env.ADMIN_NAME,
            passwordHash: hashPassword(env.ADMIN_PASSWORD),
            isActive: true,
            lastLoginAt: new Date(),
          },
        });

        await db.auditLog.create({
          data: {
            adminId: created.id,
            action: "admin.bootstrap_login",
            entity: "AdminUser",
            entityId: created.id,
            ipAddress: ipAddress ?? null,
          },
        });

        return {
          ok: true,
          source: "database",
          admin: {
            sub: created.id,
            email: created.email,
            name: created.name,
            role: "admin",
          },
        };
      }
      return { ok: false, error: "Invalid email or password." };
    }

    const admin = await db.adminUser.findUnique({
      where: { email: normalizedEmail },
    });

    if (!admin || !admin.isActive) {
      return { ok: false, error: "Invalid email or password." };
    }

    const valid = verifyPassword(passwordInput, admin.passwordHash);
    if (!valid) {
      return { ok: false, error: "Invalid email or password." };
    }

    await db.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    await db.auditLog.create({
      data: {
        adminId: admin.id,
        action: "admin.login",
        entity: "AdminUser",
        entityId: admin.id,
        ipAddress: ipAddress ?? null,
      },
    });

    return {
      ok: true,
      source: "database",
      admin: {
        sub: admin.id,
        email: admin.email,
        name: admin.name,
        role: "admin",
      },
    };
  } catch (dbError) {
    if (env.ALLOW_ENV_ADMIN_FALLBACK) {
      const envEmail = env.ADMIN_EMAIL.toLowerCase();
      if (
        normalizedEmail === envEmail &&
        passwordInput === env.ADMIN_PASSWORD
      ) {
        return {
          ok: true,
          source: "env",
          admin: {
            sub: "env-admin",
            email: envEmail,
            name: env.ADMIN_NAME,
            role: "admin",
          },
        };
      }
      return { ok: false, error: "Invalid email or password." };
    }

    console.error("Authentication database error:", dbError);
    return {
      ok: false,
      error: "Authentication service unavailable. Check database connection.",
    };
  }
}
