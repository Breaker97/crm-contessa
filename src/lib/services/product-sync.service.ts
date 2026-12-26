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
          create: item.variants.map((v) => ({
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

  const incomingVariantIds = item.variants.map((v) => v.shopifyVariantId);
  await db.productVariant.deleteMany({
    where: {
      productId: existingProductId,
      shopifyVariantId: { notIn: incomingVariantIds },
    },
  });

  for (const v of item.variants) {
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

export async function syncShopifyProducts(triggeredBy: string) {
  const syncLog = await db.productSyncLog.create({
    data: {
      status: "RUNNING",
      triggeredBy,
    },
  });

  const errors: { shopifyProductId?: string; message: string }[] = [];
  let createdCount = 0;
  let updatedCount = 0;
  let archivedCount = 0;
  let failedCount = 0;

  try {
    // 1. Fetch all products from Shopify (only ~2 paginated REST calls for 409 products)
    const { products } = await fetchAllShopifyProducts();
    const seenShopifyIds = products.map((p) => p.shopifyProductId);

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
    const BATCH_SIZE = 6;

    // 3. Process in small concurrent batches for fast Supabase syncing
    for (let i = 0; i < products.length; i += BATCH_SIZE) {
      const batch = products.slice(i, i + BATCH_SIZE);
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

    // 4. Mark unavailable/deleted Shopify products as ARCHIVED (never delete)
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

    const finalStatus = failedCount > 0 ? "PARTIAL" : "COMPLETED";

    const completed = await db.productSyncLog.update({
      where: { id: syncLog.id },
      data: {
        status: finalStatus,
        finishedAt: new Date(),
        totalFetched: products.length,
        createdCount,
        updatedCount,
        archivedCount,
        failedCount,
        errors: errors.length > 0 ? errors : undefined,
      },
    });

    await recordAuditLog({
      action: "shopify.products_synced",
      entity: "ProductSyncLog",
      entityId: completed.id,
      metadata: {
        totalFetched: products.length,
        createdCount,
        updatedCount,
        archivedCount,
        failedCount,
      },
    });

    return completed;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Shopify product sync failed.";

    return db.productSyncLog.update({
      where: { id: syncLog.id },
      data: {
        status: "FAILED",
        finishedAt: new Date(),
        failedCount: 1,
        errors: [{ message }],
      },
    });
  }
}

export async function getProductSyncSummary() {
  const [latestLog, totalShopifyProducts, recentLogs, liveShopifyCount] =
    await Promise.all([
      db.productSyncLog.findFirst({ orderBy: { startedAt: "desc" } }),
      db.product.count({
        where: { sourceType: "SHOPIFY", status: { not: "ARCHIVED" } },
      }),
      db.productSyncLog.findMany({
        orderBy: { startedAt: "desc" },
        take: 5,
      }),
      fetchShopifyProductsCount(),
    ]);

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
