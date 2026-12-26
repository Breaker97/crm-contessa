/**
 * Administrator Recovery CLI Script
 * Usage: npm run admin:reset-password -- "NewStrongPassword123!"
 */
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

async function main() {
  const newPassword = process.argv[2];
  if (!newPassword || newPassword.length < 10) {
    console.error(
      'Usage: npm run admin:reset-password -- "<NewPasswordAtLeast10Chars>"'
    );
    process.exit(1);
  }

  const email = (
    process.env.ADMIN_EMAIL || "admin@contessacollection.com"
  ).toLowerCase();

  const admin = await prisma.adminUser.findUnique({ where: { email } });
  if (!admin) {
    console.error(`No administrator found with email: ${email}`);
    process.exit(1);
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { passwordHash: hashPassword(newPassword), isActive: true },
  });

  await prisma.auditLog.create({
    data: {
      adminId: admin.id,
      action: "admin.recovery_password_reset",
      entity: "AdminUser",
      entityId: admin.id,
    },
  });

  console.log(`Password reset successfully for administrator: ${email}`);
}

main()
  .catch((err) => {
    console.error("Recovery failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
