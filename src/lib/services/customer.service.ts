import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { createPresignedDownloadUrl, isR2Configured } from "@/lib/storage/r2";
import type {
  addressInputSchema,
  customerCreateSchema,
  customerUpdateSchema,
} from "@/lib/validation/customer";
import type { z } from "zod";

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "").trim();
  return digits;
}

function phoneDigitsTail(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 ? digits.slice(-8) : digits;
}

export interface DuplicateMatch {
  id: string;
  customerCode: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  country: string;
  matchedOn: ("phone" | "whatsapp" | "email")[];
}

export async function findPotentialDuplicates(params: {
  phone?: string;
  whatsapp?: string;
  email?: string;
  excludeId?: string;
}): Promise<DuplicateMatch[]> {
  const phoneTail = params.phone ? phoneDigitsTail(params.phone) : "";
  const waTail = params.whatsapp ? phoneDigitsTail(params.whatsapp) : "";
  const emailNorm = params.email?.trim().toLowerCase() ?? "";

  const orConditions: Prisma.CustomerWhereInput[] = [];
  if (phoneTail.length >= 7) {
    orConditions.push({ phone: { endsWith: phoneTail } });
    orConditions.push({ whatsapp: { endsWith: phoneTail } });
  }
  if (waTail.length >= 7) {
    orConditions.push({ phone: { endsWith: waTail } });
    orConditions.push({ whatsapp: { endsWith: waTail } });
  }
  if (emailNorm) {
    orConditions.push({
      email: { equals: emailNorm, mode: "insensitive" },
    });
  }

  if (orConditions.length === 0) return [];

  const candidates = await db.customer.findMany({
    where: {
      AND: [
        params.excludeId ? { id: { not: params.excludeId } } : {},
        { OR: orConditions },
      ],
    },
    take: 10,
    select: {
      id: true,
      customerCode: true,
      fullName: true,
      phone: true,
      whatsapp: true,
      email: true,
      country: true,
    },
  });

  return candidates.map((c) => {
    const matchedOn: ("phone" | "whatsapp" | "email")[] = [];
    if (
      phoneTail &&
      (phoneDigitsTail(c.phone) === phoneTail ||
        (c.whatsapp && phoneDigitsTail(c.whatsapp) === phoneTail))
    ) {
      matchedOn.push("phone");
    }
    if (
      waTail &&
      ((c.whatsapp && phoneDigitsTail(c.whatsapp) === waTail) ||
        phoneDigitsTail(c.phone) === waTail)
    ) {
      matchedOn.push("whatsapp");
    }
    if (emailNorm && c.email?.toLowerCase() === emailNorm) {
      matchedOn.push("email");
    }
    return {
      id: c.id,
      customerCode: c.customerCode,
      fullName: c.fullName,
      phone: c.phone,
      email: c.email,
      country: c.country,
      matchedOn,
    };
  });
}

async function generateCustomerCode(): Promise<string> {
  const count = await db.customer.count();
  const nextNum = count + 1;
  return `CUST-${String(nextNum).padStart(4, "0")}`;
}

export async function listCustomers(params: {
  search?: string;
  country?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const q = params.search?.trim() ?? "";
  const country = params.country?.trim() ?? "";

  const where: Prisma.CustomerWhereInput = {
    AND: [
      country && country !== "all" ? { country } : {},
      q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
              { whatsapp: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { customerCode: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const [total, items, countryGroups] = await Promise.all([
    db.customer.count({ where }),
    db.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: { select: { addresses: true, orders: true } },
      },
    }),
    db.customer.groupBy({
      by: ["country"],
      _count: { id: true },
    }),
  ]);

  return {
    items: items.map((c) => ({
      id: c.id,
      customerCode: c.customerCode,
      fullName: c.fullName,
      phone: c.phone,
      email: c.email,
      whatsapp: c.whatsapp,
      country: c.country,
      city: c.city,
      area: c.area,
      totalOrders: c.totalOrders,
      totalSpent: Number(c.totalSpent),
      outstandingBalance: Number(c.outstandingBalance),
      lastOrderDate: c.lastOrderDate?.toISOString() ?? null,
      addressesCount: c._count.addresses,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    countries: countryGroups.map((g) => g.country),
  };
}

export async function getCustomerById(id: string) {
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      addresses: {
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      },
      orders: {
        orderBy: { orderedAt: "desc" },
        take: 50,
        include: {
          items: { select: { id: true, titleSnapshot: true, quantity: true } },
        },
      },
    },
  });

  if (!customer) return null;

  const rawMeas = customer.measurements as {
    sizeGuide?: {
      r2Key?: string | null;
      url?: string | null;
      fileName: string;
      mimeType: string;
    } | null;
  } | null;

  let sizeGuide: {
    fileName: string;
    mimeType: string;
    previewUrl: string | null;
    downloadUrl: string | null;
    r2Key?: string | null;
    url?: string | null;
  } | null = null;

  if (rawMeas?.sizeGuide) {
    const sg = rawMeas.sizeGuide;
    let previewUrl: string | null = sg.url ?? null;
    let downloadUrl: string | null = sg.url ?? null;
    if (sg.r2Key && isR2Configured()) {
      try {
        [previewUrl, downloadUrl] = await Promise.all([
          createPresignedDownloadUrl({ key: sg.r2Key, expiresInSeconds: 180 }),
          createPresignedDownloadUrl({
            key: sg.r2Key,
            expiresInSeconds: 180,
            downloadFileName: sg.fileName,
          }),
        ]);
      } catch {
        previewUrl = null;
        downloadUrl = null;
      }
    }
    sizeGuide = {
      fileName: sg.fileName,
      mimeType: sg.mimeType,
      r2Key: sg.r2Key,
      url: sg.url,
      previewUrl,
      downloadUrl,
    };
  }

  return {
    id: customer.id,
    customerCode: customer.customerCode,
    fullName: customer.fullName,
    phone: customer.phone,
    secondaryPhone: customer.secondaryPhone,
    email: customer.email,
    whatsapp: customer.whatsapp,
    country: customer.country,
    city: customer.city,
    area: customer.area,
    notes: customer.notes,
    sizeGuide,
    totalOrders: customer.totalOrders,
    totalSpent: Number(customer.totalSpent),
    outstandingBalance: Number(customer.outstandingBalance),
    lastOrderDate: customer.lastOrderDate?.toISOString() ?? null,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
    addresses: customer.addresses,
    orders: customer.orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      paymentStatus: o.paymentStatus,
      totalAmount: Number(o.totalAmount),
      currency: o.currency,
      orderedAt: o.orderedAt.toISOString(),
      itemsSummary: o.items
        .map((i) => `${i.titleSnapshot} ×${i.quantity}`)
        .join(", "),
    })),
  };
}

export async function createCustomer(
  input: z.infer<typeof customerCreateSchema>
) {
  const normalizedPhone = normalizePhone(input.phone);
  const normalizedSecondary = input.secondaryPhone?.trim()
    ? normalizePhone(input.secondaryPhone)
    : null;
  const normalizedEmail = input.email?.trim().toLowerCase() || null;
  const normalizedWhatsapp = input.whatsapp?.trim()
    ? normalizePhone(input.whatsapp)
    : normalizedPhone;

  const customerCode = await generateCustomerCode();

  return db.customer.create({
    data: {
      customerCode,
      fullName: input.fullName.trim(),
      phone: normalizedPhone,
      secondaryPhone: normalizedSecondary,
      email: normalizedEmail,
      whatsapp: normalizedWhatsapp,
      country: input.country.trim(),
      city: input.city?.trim() || null,
      area: input.area?.trim() || null,
      notes: input.notes?.trim() || null,
      ...(input.sizeGuide
        ? {
            measurements: {
              sizeGuide: input.sizeGuide,
            } as Prisma.InputJsonValue,
          }
        : {}),
      addresses: input.initialAddress
        ? {
            create: {
              label: input.initialAddress.label || "Home",
              country: input.initialAddress.country || input.country,
              emirate: input.initialAddress.emirate,
              city: input.initialAddress.city || input.city || null,
              area: input.initialAddress.area || input.area || null,
              street: input.initialAddress.street,
              building: input.initialAddress.building || null,
              villaFlat: input.initialAddress.villaFlat || null,
              postalCode: input.initialAddress.postalCode || null,
              instructions: input.initialAddress.instructions || null,
              isDefault: true,
            },
          }
        : undefined,
    },
    include: { addresses: true },
  });
}

export async function updateCustomer(
  id: string,
  input: z.infer<typeof customerUpdateSchema>
) {
  const normalizedPhone = normalizePhone(input.phone);
  const normalizedSecondary = input.secondaryPhone?.trim()
    ? normalizePhone(input.secondaryPhone)
    : null;
  const normalizedEmail = input.email?.trim().toLowerCase() || null;
  const normalizedWhatsapp = input.whatsapp?.trim()
    ? normalizePhone(input.whatsapp)
    : null;

  return db.customer.update({
    where: { id },
    data: {
      fullName: input.fullName.trim(),
      phone: normalizedPhone,
      secondaryPhone: normalizedSecondary,
      email: normalizedEmail,
      whatsapp: normalizedWhatsapp,
      country: input.country.trim(),
      city: input.city?.trim() || null,
      area: input.area?.trim() || null,
      notes: input.notes?.trim() || null,
      ...(input.sizeGuide !== undefined
        ? {
            measurements: (input.sizeGuide
              ? { sizeGuide: input.sizeGuide }
              : {}) as Prisma.InputJsonValue,
          }
        : {}),
    },
  });
}

export async function addCustomerAddress(
  customerId: string,
  input: z.infer<typeof addressInputSchema>
) {
  if (input.isDefault) {
    await db.customerAddress.updateMany({
      where: { customerId },
      data: { isDefault: false },
    });
  }

  return db.customerAddress.create({
    data: {
      customerId,
      label: input.label || "Home",
      country: input.country,
      emirate: input.emirate,
      city: input.city || null,
      area: input.area || null,
      street: input.street,
      building: input.building || null,
      villaFlat: input.villaFlat || null,
      postalCode: input.postalCode || null,
      instructions: input.instructions || null,
      isDefault: input.isDefault ?? false,
    },
  });
}

export async function updateCustomerAddress(
  customerId: string,
  addressId: string,
  input: z.infer<typeof addressInputSchema>
) {
  if (input.isDefault) {
    await db.customerAddress.updateMany({
      where: { customerId },
      data: { isDefault: false },
    });
  }

  return db.customerAddress.update({
    where: { id: addressId, customerId },
    data: {
      label: input.label || "Home",
      country: input.country,
      emirate: input.emirate,
      city: input.city || null,
      area: input.area || null,
      street: input.street,
      building: input.building || null,
      villaFlat: input.villaFlat || null,
      postalCode: input.postalCode || null,
      instructions: input.instructions || null,
      isDefault: input.isDefault ?? false,
    },
  });
}

export async function deleteCustomerAddress(
  customerId: string,
  addressId: string
) {
  return db.customerAddress.delete({
    where: { id: addressId, customerId },
  });
}
