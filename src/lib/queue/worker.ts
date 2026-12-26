import { Worker, type Job } from "bullmq";
import { getRedisConnection } from "@/lib/queue/redis";
import { QUEUE_NAMES, type QueueName, type QueuePayloads } from "@/lib/queue/queues";

type JobProcessor<K extends QueueName> = (
  job: Job<QueuePayloads[K]>
) => Promise<void>;

/**
 * Worker registry stub for future background job processors (Parts 2-8).
 * Run in a dedicated worker process when deployed with Docker Compose.
 */
export function createWorker<K extends QueueName>(
  queueName: K,
  processor: JobProcessor<K>
): Worker<QueuePayloads[K]> {
  const worker = new Worker<QueuePayloads[K]>(queueName, processor, {
    connection: getRedisConnection(),
    concurrency: 5,
  });

  worker.on("failed", (job, err) => {
    console.error(`[Worker:${queueName}] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}

export function registerFoundationWorkers() {
  return [
    createWorker(QUEUE_NAMES.SHOPIFY_PRODUCT_SYNC, async (job) => {
      console.log("[Worker] Shopify product sync stub:", job.data);
    }),
    createWorker(QUEUE_NAMES.INVOICE_GENERATION, async (job) => {
      console.log("[Worker] Invoice generation stub:", job.data);
    }),
    createWorker(QUEUE_NAMES.CUSTOMER_NOTIFICATIONS, async (job) => {
      console.log("[Worker] Customer notification stub:", job.data);
    }),
    createWorker(QUEUE_NAMES.ANALYTICS_ROLLUP, async (job) => {
      console.log("[Worker] Analytics rollup stub:", job.data);
    }),
  ];
}
