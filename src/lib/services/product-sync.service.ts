import { db } from "@/lib/db";
import {
  fetchAllShopifyProducts,
  fetchShopifyProductsCount,
  type NormalizedShopifyProduct,
} from "@/lib/integrations/shopify-products";
import { recordAuditLog } from "@/lib/services/audit.service";

async function syncSingleProduct(
  item: NormalizedShopifyProduct,
  existingProductId: string | undefined,
  now: Date
): Promise<"created" | "updated"> {
  // Guard against duplicate SKUs across Shopify variants/products (Prisma ProductVariant.sku is @unique)
  const candidateSkus = Array.from(
    new Set(item.variants.map((v) => v.sku).filter((s): s is string => Boolean(s)))
  );
  const takenSkuMap = new Map<string, string>();
  if (candidateSkus.length > 0) {
    const existingWithSku = await db.productVariant.findMany({
      where: { sku: { in: candidateSkus } },
      select: { sku: true, shopifyVariantId: true },
    });
    for (const row of existingWithSku) {
      if (row.sku && row.shopifyVariantId) {
        takenSkuMap.set(row.sku, row.shopifyVariantId);
      } else if (row.sku) {
        takenSkuMap.set(row.sku, "__custom__");
      }
    }
  }

  const seenSkusInProduct = new Set<string>();
  const safeVariants = item.variants.map((v) => {
    let safeSku = v.sku;
    if (safeSku) {
      const owner = takenSkuMap.get(safeSku);
      if (
        seenSkusInProduct.has(safeSku) ||
        (owner && owner !== v.shopifyVariantId)
      ) {
        safeSku = null;
      } else {
        seenSkusInProduct.add(safeSku);
      }
    }
    return { ...v, sku: safeSku };
  });

  if (!existingProductId) {
    await db.product.create({
      data: {
        sourceType: "SHOPIFY",
        status: item.status,
        shopifyProductId: item.shopifyProductId,
        handle: item.handle,
        title: item.title,
        description: item.description,
        category: item.category,
        vendor: item.vendor,
        basePrice: item.basePrice,
        compareAtPrice: item.compareAtPrice,
        currency: "AED",
        isActive: item.status === "ACTIVE",
        syncedAt: now,
        ...(item.shopifyCreatedAt ? { createdAt: item.shopifyCreatedAt } : {}),
        variants: {
          create: safeVariants.map((v) => ({
            shopifyVariantId: v.shopifyVariantId,
            sku: v.sku,
            title: v.title,
            size: v.size,
            color: v.color,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            inventoryTracked: v.inventoryTracked,
            inventoryQty: v.inventoryQty,
          })),
        },
        images: {
          create: item.images.map((img) => ({
            shopifyImageId: img.shopifyImageId,
            url: img.url,
            altText: img.altText,
            position: img.position,
          })),
        },
      },
    });
    return "created";
  }

  // Update product without long-lived interactive transactions (safe for PgBouncer)
  await db.product.update({
    where: { id: existingProductId },
    data: {
      status: item.status,
      handle: item.handle,
      title: item.title,
      description: item.description,
      category: item.category,
      vendor: item.vendor,
      basePrice: item.basePrice,
      compareAtPrice: item.compareAtPrice,
      isActive: item.status === "ACTIVE",
      syncedAt: now,
      ...(item.shopifyCreatedAt ? { createdAt: item.shopifyCreatedAt } : {}),
    },
  });

  const incomingVariantIds = safeVariants.map((v) => v.shopifyVariantId);
  await db.productVariant.deleteMany({
    where: {
      productId: existingProductId,
      shopifyVariantId: { notIn: incomingVariantIds },
    },
  });

  for (const v of safeVariants) {
    await db.productVariant.upsert({
      where: { shopifyVariantId: v.shopifyVariantId },
      update: {
        sku: v.sku,
        title: v.title,
        size: v.size,
        color: v.color,
        price: v.price,
        compareAtPrice: v.compareAtPrice,
        inventoryTracked: v.inventoryTracked,
        inventoryQty: v.inventoryQty,
      },
      create: {
        productId: existingProductId,
        shopifyVariantId: v.shopifyVariantId,
        sku: v.sku,
        title: v.title,
        size: v.size,
        color: v.color,
        price: v.price,
        compareAtPrice: v.compareAtPrice,
        inventoryTracked: v.inventoryTracked,
        inventoryQty: v.inventoryQty,
      },
    });
  }

  await db.productImage.deleteMany({
    where: { productId: existingProductId },
  });
  if (item.images.length > 0) {
    await db.productImage.createMany({
      data: item.images.map((img) => ({
        productId: existingProductId,
        shopifyImageId: img.shopifyImageId,
        url: img.url,
        altText: img.altText,
        position: img.position,
      })),
    });
  }

  return "updated";
}

export async function syncShopifyProducts(
  triggeredBy: string,
  options?: { offset?: number; limit?: number; syncLogId?: string }
) {
  const offset = Math.max(0, options?.offset ?? 0);
  const limit = Math.min(100, Math.max(10, options?.limit ?? 35));

  // Mark stale RUNNING logs (> 10 minutes old) as FAILED so timed-out runs don't stay RUNNING
  if (offset === 0 && !options?.syncLogId) {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    await db.productSyncLog.updateMany({
      where: {
        status: "RUNNING",
        startedAt: { lt: tenMinutesAgo },
      },
      data: {
        status: "FAILED",
        finishedAt: new Date(),
        errors: [{ message: "Previous sync timed out." }],
      },
    });
  }

  const syncLog = options?.syncLogId
    ? await db.productSyncLog.findUnique({ where: { id: options.syncLogId } })
    : null;

  const activeSyncLog =
    syncLog ??
    (await db.productSyncLog.create({
      data: {
        status: "RUNNING",
        triggeredBy,
      },
    }));

  const existingErrors = Array.isArray(activeSyncLog.errors)
    ? (activeSyncLog.errors as { shopifyProductId?: string; message: string }[])
    : [];
  const errors = [...existingErrors];
  let createdCount = activeSyncLog.createdCount;
  let updatedCount = activeSyncLog.updatedCount;
  let archivedCount = activeSyncLog.archivedCount;
  let failedCount = activeSyncLog.failedCount;

  try {
    // 1. Fetch all products from Shopify (~2 fast REST pages)
    const { products } = await fetchAllShopifyProducts();
    const totalFetched = products.length;
    const chunk = products.slice(offset, offset + limit);
    const isLastChunk = offset + chunk.length >= totalFetched;

    // 2. Preload existing Shopify product IDs in a single query
    const existingRows = await db.product.findMany({
      where: { sourceType: "SHOPIFY" },
      select: { id: true, shopifyProductId: true },
    });
    const existingMap = new Map<string, string>();
    for (const row of existingRows) {
      if (row.shopifyProductId) {
        existingMap.set(row.shopifyProductId, row.id);
      }
    }

    const now = new Date();
    const BATCH_SIZE = 8;

    // 3. Process only this chunk so each HTTP request finishes well under Amplify's timeout
    for (let i = 0; i < chunk.length; i += BATCH_SIZE) {
      const batch = chunk.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((item) =>
          syncSingleProduct(
            item,
            existingMap.get(item.shopifyProductId),
            now
          )
        )
      );

      results.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          if (res.value === "created") createdCount += 1;
          else updatedCount += 1;
        } else {
          failedCount += 1;
          errors.push({
            shopifyProductId: batch[idx]?.shopifyProductId,
            message:
              res.reason instanceof Error
                ? res.reason.message
                : "Failed to upsert product",
          });
        }
      });
    }

    // 4. Only archive removed products and finalize on the last chunk
    if (isLastChunk) {
      const seenShopifyIds = products.map((p) => p.shopifyProductId);
      const archivedResult = await db.product.updateMany({
        where: {
          sourceType: "SHOPIFY",
          status: { not: "ARCHIVED" },
          shopifyProductId: { notIn: seenShopifyIds },
        },
        data: {
          status: "ARCHIVED",
          isActive: false,
        },
      });
      archivedCount = archivedResult.count;
    }

    const finalStatus = isLastChunk
      ? failedCount > 0
        ? "PARTIAL"
        : "COMPLETED"
      : "RUNNING";

    const updatedLog = await db.productSyncLog.update({
      where: { id: activeSyncLog.id },
      data: {
        status: finalStatus,
        finishedAt: isLastChunk ? new Date() : null,
        totalFetched,
        createdCount,
        updatedCount,
        archivedCount,
        failedCount,
        errors: errors.length > 0 ? errors : undefined,
      },
    });

    if (isLastChunk) {
      await recordAuditLog({
        action: "shopify.products_synced",
        entity: "ProductSyncLog",
        entityId: updatedLog.id,
        metadata: {
          totalFetched,
          createdCount,
          updatedCount,
          archivedCount,
          failedCount,
        },
      });
    }

    return {
      syncLog: updatedLog,
      done: isLastChunk,
      nextOffset: offset + chunk.length,
      totalFetched,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Shopify product sync failed.";

    try {
      const failedLog = await db.productSyncLog.update({
        where: { id: activeSyncLog.id },
        data: {
          status: "FAILED",
          finishedAt: new Date(),
          failedCount: failedCount + 1,
          errors: [...errors, { message }],
        },
      });

      return {
        syncLog: failedLog,
        done: true,
        nextOffset: offset,
        totalFetched: failedLog.totalFetched,
      };
    } catch (logErr) {
      console.error("[product-sync] Failed to update sync log after error:", logErr);
      return {
        syncLog: {
          ...activeSyncLog,
          status: "FAILED",
          finishedAt: new Date(),
          failedCount: failedCount + 1,
          errors: [...errors, { message }],
        },
        done: true,
        nextOffset: offset,
        totalFetched: activeSyncLog.totalFetched,
      };
    }
  }
}

let cachedShopifyCount: { value: number | null; expiresAt: number } | null = null;

async function getCachedShopifyProductsCount(): Promise<number | null> {
  const now = Date.now();
  if (cachedShopifyCount && cachedShopifyCount.expiresAt > now) {
    return cachedShopifyCount.value;
  }
  const value = await fetchShopifyProductsCount();
  cachedShopifyCount = { value, expiresAt: now + 5 * 60 * 1000 };
  return value;
}

export async function getProductSyncSummary() {
  // Auto-expire stale RUNNING logs (> 5 min old) so the UI never stays stuck
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  await db.productSyncLog.updateMany({
    where: {
      status: "RUNNING",
      startedAt: { lt: fiveMinutesAgo },
    },
    data: {
      status: "FAILED",
      finishedAt: new Date(),
      errors: [{ message: "Previous sync timed out." }],
    },
  });

  const [totalShopifyProducts, recentLogs, liveShopifyCount] =
    await Promise.all([
      db.product.count({
        where: { sourceType: "SHOPIFY" },
      }),
      db.productSyncLog.findMany({
        orderBy: { startedAt: "desc" },
        take: 5,
      }),
      getCachedShopifyProductsCount(),
    ]);
  const latestLog = recentLogs[0] ?? null;

  const shopifyStoreTotal =
    liveShopifyCount ?? latestLog?.totalFetched ?? totalShopifyProducts;
  const balanceToSync = Math.max(0, shopifyStoreTotal - totalShopifyProducts);
  const syncPercent =
    shopifyStoreTotal > 0
      ? Math.min(
          100,
          Math.round((totalShopifyProducts / shopifyStoreTotal) * 100)
        )
      : 0;

  return {
    latestLog,
    totalShopifyProducts,
    shopifyStoreTotal,
    balanceToSync,
    syncPercent,
    recentLogs,
  };
}
