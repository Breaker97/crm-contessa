import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/auth/session";

const lookupSchema = z.object({
  phone: z.string().trim().optional().default(""),
  email: z.string().trim().optional().default(""),
});

function tailDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 ? digits.slice(-8) : digits;
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = lookupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ customer: null });
    }

    const phoneTail = tailDigits(parsed.data.phone);
    const emailNorm = parsed.data.email.trim().toLowerCase();

    const orConditions = [];
    if (phoneTail.length >= 7) {
      orConditions.push({ phone: { endsWith: phoneTail } });
      orConditions.push({ secondaryPhone: { endsWith: phoneTail } });
      orConditions.push({ whatsapp: { endsWith: phoneTail } });
    }
    if (emailNorm && emailNorm.includes("@")) {
      orConditions.push({
        email: { equals: emailNorm, mode: "insensitive" as const },
      });
    }

    if (orConditions.length === 0) {
      return NextResponse.json({ ok: true, customer: null });
    }

    const customer = await db.customer.findFirst({
      where: { OR: orConditions },
      include: {
        addresses: {
          orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
        },
      },
    });

    return NextResponse.json({
      ok: true,
      customer: customer
        ? {
            id: customer.id,
            customerCode: customer.customerCode,
            fullName: customer.fullName,
            phone: customer.phone,
            secondaryPhone: customer.secondaryPhone,
            whatsapp: customer.whatsapp,
            email: customer.email,
            country: customer.country,
            city: customer.city,
            area: customer.area,
            addresses: customer.addresses,
          }
        : null,
    });
  } catch {
    return NextResponse.json({ ok: true, customer: null });
  }
}
