import crypto from "crypto";
import { getEnv } from "@/lib/env";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const usedNonces = new Map<string, number>();

function pruneExpiredNonces() {
  const now = Date.now();
  for (const [nonce, exp] of usedNonces.entries()) {
    if (exp < now) {
      usedNonces.delete(nonce);
    }
  }
}

function hashAnswer(answer: string): string {
  return crypto
    .createHash("sha256")
    .update(answer.trim().toUpperCase())
    .digest("hex");
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

function randomCode(length: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

export function createSecurityChallenge(): {
  question: string;
  challengeToken: string;
} {
  const kind = crypto.randomInt(0, 3);
  let question = "";
  let answer = "";

  if (kind === 0) {
    const a = crypto.randomInt(11, 39);
    const b = crypto.randomInt(3, 19);
    const isAdd = crypto.randomInt(0, 2) === 0;
    question = isAdd
      ? `Security Check: What is ${a} + ${b}?`
      : `Security Check: What is ${a} - ${b}?`;
    answer = String(isAdd ? a + b : a - b);
  } else if (kind === 1) {
    const code = randomCode(6);
    question = `Type this security text: ${code}`;
    answer = code;
  } else {
    const code = randomCode(4);
    question = `Type this code in reverse: ${code}`;
    answer = code.split("").reverse().join("");
  }

  const payload = {
    answerHash: hashAnswer(answer),
    nonce: crypto.randomBytes(12).toString("hex"),
    exp: Date.now() + CHALLENGE_TTL_MS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64, getEnv().AUTH_SECRET);

  return {
    question,
    challengeToken: `${payloadB64}.${sig}`,
  };
}

export function verifySecurityChallenge(
  challengeToken: string,
  userAnswer: string
): { ok: boolean; error?: string } {
  if (!challengeToken || !userAnswer.trim()) {
    return { ok: false, error: "Please answer the security question." };
  }

  const parts = challengeToken.split(".");
  if (parts.length !== 2) {
    return { ok: false, error: "Invalid security challenge." };
  }

  const [payloadB64, receivedSig] = parts;
  const expectedSig = signPayload(payloadB64, getEnv().AUTH_SECRET);

  const a = Buffer.from(receivedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: "Security challenge signature invalid." };
  }

  let parsed: { answerHash?: string; nonce?: string; exp?: number };
  try {
    parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { answerHash?: string; nonce?: string; exp?: number };
  } catch {
    return { ok: false, error: "Malformed security challenge." };
  }

  if (!parsed.exp || Date.now() > parsed.exp) {
    return { ok: false, error: "Security challenge expired. Please refresh." };
  }

  pruneExpiredNonces();
  if (!parsed.nonce || usedNonces.has(parsed.nonce)) {
    return {
      ok: false,
      error: "Security challenge already used. Please answer the new one.",
    };
  }
  usedNonces.set(parsed.nonce, parsed.exp);

  const userHash = hashAnswer(userAnswer);
  const expectedHash = parsed.answerHash ?? "";
  const ha = Buffer.from(userHash, "utf8");
  const hb = Buffer.from(expectedHash, "utf8");
  if (ha.length !== hb.length || !crypto.timingSafeEqual(ha, hb)) {
    return { ok: false, error: "Incorrect security answer." };
  }

  return { ok: true };
}
