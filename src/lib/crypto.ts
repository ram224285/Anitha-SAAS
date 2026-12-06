import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/** New intake key: "ik_" + 32 random bytes (base64url). Shown once, only its hash is stored. */
export function generateIntakeKey(): string {
  return `ik_${randomBytes(32).toString("base64url")}`;
}

export function hmacSha256Hex(secret: string, message: string): string {
  return createHmac("sha256", secret).update(message).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
