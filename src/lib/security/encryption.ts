import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "crypto";
import { getEnv } from "@/lib/env";

const ALGORITHM = "aes-256-gcm";

function deriveKey(): Buffer {
  const secret = getEnv().AUTH_SECRET;
  return createHash("sha256").update(secret).digest();
}

/**
 * Encrypts a JSON-serializable object using AES-256-GCM.
 * Format: ivHex:authTagHex:cipherTextHex
 */
export function encryptSecrets(data: Record<string, string>): string {
  const key = deriveKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const plaintext = JSON.stringify(data);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts an AES-256-GCM payload created by encryptSecrets.
 */
export function decryptSecrets(
  payload: string | null | undefined
): Record<string, string> {
  if (!payload) return {};
  const parts = payload.split(":");
  if (parts.length !== 3) return {};

  const [ivHex, tagHex, cipherHex] = parts;
  if (!ivHex || !tagHex || !cipherHex) return {};

  try {
    const key = deriveKey();
    const decipher = createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(cipherHex, "hex")),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString("utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}
