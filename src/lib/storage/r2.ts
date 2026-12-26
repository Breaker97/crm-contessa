import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getEnv } from "@/lib/env";

let r2Client: S3Client | null = null;

export type StorageFolder =
  | "invoices"
  | "products"
  | "returns"
  | "communications"
  | "exports"
  | "employees";

export function isR2Configured(): boolean {
  const env = getEnv();
  const endpoint =
    env.R2_ENDPOINT ||
    (env.R2_ACCOUNT_ID
      ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
      : "");
  return Boolean(
    endpoint && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME
  );
}

export function getR2Client(): S3Client {
  if (r2Client) return r2Client;

  const env = getEnv();
  const endpoint =
    env.R2_ENDPOINT ||
    (env.R2_ACCOUNT_ID
      ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
      : "");

  if (!endpoint || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) {
    throw new Error(
      "Cloudflare R2 storage is not configured. Set R2_ACCOUNT_ID (or R2_ENDPOINT), R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY."
    );
  }

  r2Client = new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });

  return r2Client;
}

export function buildStorageKey(
  folder: StorageFolder,
  filename: string
): string {
  const sanitized = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const datePrefix = new Date().toISOString().slice(0, 10);
  return `${folder}/${datePrefix}/${Date.now()}-${sanitized}`;
}

export function buildEmployeeStorageKey(
  employeeId: string,
  subFolder: string,
  filename: string
): string {
  const sanitized = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `employees/${employeeId}/${subFolder}/${Date.now()}-${sanitized}`;
}

export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const env = getEnv();
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.key,
    ContentType: params.contentType,
  });

  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 300,
  });
}

export async function createPresignedDownloadUrl(params: {
  key: string;
  expiresInSeconds?: number;
  downloadFileName?: string;
}): Promise<string> {
  const env = getEnv();
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.key,
    ...(params.downloadFileName
      ? {
          ResponseContentDisposition: `attachment; filename="${params.downloadFileName.replace(
            /"/g,
            ""
          )}"`,
        }
      : {
          ResponseContentDisposition: "inline",
        }),
  });

  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 180,
  });
}

export async function uploadBufferToR2(params: {
  key: string;
  body: Buffer | Uint8Array | string;
  contentType: string;
}): Promise<{ key: string; publicUrl: string | null }> {
  const env = getEnv();
  const client = getR2Client();

  await client.send(
    new PutObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    })
  );

  const publicUrl = env.R2_PUBLIC_URL
    ? `${env.R2_PUBLIC_URL.replace(/\/$/, "")}/${params.key}`
    : null;

  return { key: params.key, publicUrl };
}

export async function deleteR2Object(key: string): Promise<void> {
  const env = getEnv();
  const client = getR2Client();

  await client.send(
    new DeleteObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: key,
    })
  );
}
