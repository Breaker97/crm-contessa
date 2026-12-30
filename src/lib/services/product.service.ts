import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type { customProductCreateSchema } from "@/lib/validation/product";
import type { z } from "zod";

export async function listProducts(params: {
  search?: string;
  sourceType?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, params.pageSize ?? 24));
  const q = params.search?.trim() ?? "";

  const where: Prisma.ProductWhereInput = {
    AND: [
      params.sourceType && params.sourceType !== "all"
        ? { sourceType: params.sourceType as "SHOPIFY" | "CUSTOM" }
        : {},
      params.status && params.status !== "all"
        ? { status: params.status as "ACTIVE" | "DRAFT" | "ARCHIVED" }
        : {},
      q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
              { category: { contains: q, mode: "insensitive" } },
              {
                variants: {
                  some: { sku: { contains: q, mode: "insensitive" } },
                },
              },
            ],
          }
        : {},
    ],
  };

  const [total, items, allMatching] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        images: { orderBy: { position: "asc" }, take: 1 },
        variants: {
          select: {
            id: true,
            sku: true,
            size: true,
            color: true,
            price: true,
            inventoryTracked: true,
            inventoryQty: true,
          },
        },
      },
    }),
    db.product.findMany({
      where,
      select: {
        status: true,
        sourceType: true,
        basePrice: true,
        compareAtPrice: true,
      },
    }),
  ]);

  let activeCount = 0;
  let onSaleCount = 0;
  let shopifyCount = 0;
  let customCount = 0;
  for (const row of allMatching) {
    if (row.status === "ACTIVE") activeCount += 1;
    if (row.compareAtPrice !== null && Number(row.compareAtPrice) > Number(row.basePrice)) {
      onSaleCount += 1;
    }
    if (row.sourceType === "SHOPIFY") shopifyCount += 1;
    else customCount += 1;
  }

  return {
    items: items.map((p) => ({
      id: p.id,
      sourceType: p.sourceType,
      status: p.status,
      shopifyProductId: p.shopifyProductId,
      title: p.title,
      category: p.category,
      sku: p.sku ?? p.variants[0]?.sku ?? null,
      basePrice: Number(p.basePrice),
      compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
      currency: p.currency,
      syncedAt: p.syncedAt?.toISOString() ?? null,
      primaryImageUrl: p.images[0]?.url ?? null,
      variantsCount: p.variants.length,
      sizes: Array.from(
        new Set(p.variants.map((v) => v.size).filter(Boolean))
      ) as string[],
      colors: Array.from(
        new Set(p.variants.map((v) => v.color).filter(Boolean))
      ) as string[],
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    stats: {
      activeCount,
      onSaleCount,
      shopifyCount,
      customCount,
    },
  };
}

export async function getProductById(id: string) {
  const product = await db.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { position: "asc" } },
      variants: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!product) return null;

  return {
    id: product.id,
    sourceType: product.sourceType,
    status: product.status,
    shopifyProductId: product.shopifyProductId,
    handle: product.handle,
    title: product.title,
    description: product.description,
    category: product.category,
    vendor: product.vendor,
    sku: product.sku,
    basePrice: Number(product.basePrice),
    compareAtPrice: product.compareAtPrice
      ? Number(product.compareAtPrice)
      : null,
    currency: product.currency,
    syncedAt: product.syncedAt?.toISOString() ?? null,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
    images: product.images.map((img) => ({
      id: img.id,
      url: img.url,
      r2Key: img.r2Key,
      altText: img.altText,
      position: img.position,
    })),
    variants: product.variants.map((v) => ({
      id: v.id,
      shopifyVariantId: v.shopifyVariantId,
      sku: v.sku,
      title: v.title,
      size: v.size,
      color: v.color,
      price: Number(v.price),
      compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
      inventoryTracked: v.inventoryTracked,
      inventoryQty: v.inventoryQty,
    })),
  };
}

export async function createCustomProduct(
  input: z.infer<typeof customProductCreateSchema>
) {
  const variantsToCreate =
    input.variants.length > 0
      ? input.variants
      : [
          {
            title: "Standard",
            sku: input.sku || "",
            size: "",
            color: "",
            price: input.basePrice,
            compareAtPrice: input.compareAtPrice ?? null,
            inventoryQty: null,
          },
        ];

  return db.product.create({
    data: {
      sourceType: "CUSTOM",
      status: input.status,
      title: input.title,
      description: input.description || null,
      category: input.category || null,
      sku: input.sku || null,
      basePrice: input.basePrice,
      compareAtPrice: input.compareAtPrice ?? null,
      currency: "AED",
      isActive: input.status === "ACTIVE",
      variants: {
        create: variantsToCreate.map((v) => ({
          title: v.title,
          sku: v.sku || null,
          size: v.size || null,
          color: v.color || null,
          price: v.price,
          compareAtPrice: v.compareAtPrice ?? null,
          inventoryTracked: typeof v.inventoryQty === "number",
          inventoryQty: v.inventoryQty ?? null,
        })),
      },
      images: {
        create: input.images.map((img, idx) => ({
          url: img.url,
          r2Key: img.r2Key ?? null,
          altText: img.altText || input.title,
          position: idx + 1,
        })),
      },
    },
    include: { images: true, variants: true },
  });
}

export async function updateCustomProduct(
  id: string,
  input: z.infer<typeof customProductCreateSchema>
) {
  const existing = await db.product.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("NOT_FOUND");
  }
  if (existing.sourceType !== "CUSTOM") {
    throw new Error("READ_ONLY_SHOPIFY");
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.product.update({
      where: { id },
      data: {
        status: input.status,
        title: input.title,
        description: input.description || null,
        category: input.category || null,
        sku: input.sku || null,
        basePrice: input.basePrice,
        compareAtPrice: input.compareAtPrice ?? null,
        isActive: input.status === "ACTIVE",
      },
    });

    await tx.productVariant.deleteMany({ where: { productId: id } });
    if (input.variants.length > 0) {
      await tx.productVariant.createMany({
        data: input.variants.map((v) => ({
          productId: id,
          title: v.title,
          sku: v.sku || null,
          size: v.size || null,
          color: v.color || null,
          price: v.price,
          compareAtPrice: v.compareAtPrice ?? null,
          inventoryTracked: typeof v.inventoryQty === "number",
          inventoryQty: v.inventoryQty ?? null,
        })),
      });
    }

    await tx.productImage.deleteMany({ where: { productId: id } });
    if (input.images.length > 0) {
      await tx.productImage.createMany({
        data: input.images.map((img, idx) => ({
          productId: id,
          url: img.url,
          r2Key: img.r2Key ?? null,
          altText: img.altText || input.title,
          position: idx + 1,
        })),
      });
    }

    return updated;
  });
}

export async function deleteCustomProduct(id: string) {
  const existing = await db.product.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("NOT_FOUND");
  }
  if (existing.sourceType !== "CUSTOM") {
    throw new Error("READ_ONLY_SHOPIFY");
  }

  await db.product.delete({ where: { id } });
}
