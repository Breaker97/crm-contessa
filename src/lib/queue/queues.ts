import { Queue, type JobsOptions } from "bullmq";
import { getRedisConnection } from "@/lib/queue/redis";

export const QUEUE_NAMES = {
  SHOPIFY_PRODUCT_SYNC: "shopify-product-sync",
  INVOICE_GENERATION: "invoice-generation",
  CUSTOMER_NOTIFICATIONS: "customer-notifications",
  ANALYTICS_ROLLUP: "analytics-rollup",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export interface QueuePayloads {
  [QUEUE_NAMES.SHOPIFY_PRODUCT_SYNC]: {
    triggeredBy: string;
    fullSync?: boolean;
  };
  [QUEUE_NAMES.INVOICE_GENERATION]: {
    orderId: string;
    regenerate?: boolean;
  };
  [QUEUE_NAMES.CUSTOMER_NOTIFICATIONS]: {
    customerId: string;
    channel: "whatsapp" | "email" | "sms";
    templateKey: string;
    variables?: Record<string, string>;
  };
  [QUEUE_NAMES.ANALYTICS_ROLLUP]: {
    period: "daily" | "monthly";
    dateIso: string;
  };
}

const queueInstances = new Map<QueueName, Queue>();

export function getQueue<K extends QueueName>(
  name: K
): Queue<QueuePayloads[K], unknown, string> {
  const existing = queueInstances.get(name);
  if (existing) {
    return existing as Queue<QueuePayloads[K], unknown, string>;
  }

  const queue = new Queue<QueuePayloads[K], unknown, string>(name, {
    connection: getRedisConnection(),
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 2000,
      },
      removeOnComplete: 100,
      removeOnFail: 250,
    },
  });

  queueInstances.set(name, queue as Queue);
  return queue;
}

export async function enqueueJob<K extends QueueName>(
  queueName: K,
  jobName: string,
  payload: QueuePayloads[K],
  options?: JobsOptions
) {
  const queue = getQueue(queueName) as Queue;
  return queue.add(jobName, payload, options);
}
