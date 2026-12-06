import "server-only";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";

/** Cron routes require header x-cron-secret = CRON_SECRET (or Vercel Cron's Bearer token). */
export function isCronAuthorized(req: Request): boolean {
  const secret = env.cronSecret();
  const header = req.headers.get("x-cron-secret") ?? "";
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return (header !== "" && safeEqual(header, secret)) || (bearer !== "" && safeEqual(bearer, secret));
}
