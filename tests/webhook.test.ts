import { describe, expect, it } from "vitest";
import { createHmac } from "crypto";
import { verifySignature, normalizeOutcome, parseScore } from "@/lib/webhooks/elevenlabs";

const secret = "wsec_test";
const body = JSON.stringify({ type: "post_call_transcription", data: {} });
const sign = (t: number, b = body, s = secret) => `t=${t},v0=${createHmac("sha256", s).update(`${t}.${b}`).digest("hex")}`;

describe("verifySignature", () => {
  const now = 1_800_000_000_000;
  const t = now / 1000;
  it("accepts a valid signature", () => expect(verifySignature(body, sign(t), secret, now)).toEqual({ ok: true }));
  it("rejects a tampered body", () => expect(verifySignature(body + " ", sign(t), secret, now).ok).toBe(false));
  it("rejects the wrong secret", () => expect(verifySignature(body, sign(t, body, "other"), secret, now).ok).toBe(false));
  it("rejects older than 30 minutes", () => expect(verifySignature(body, sign(t - 31 * 60), secret, now).ok).toBe(false));
  it("accepts 29 minutes old", () => expect(verifySignature(body, sign(t - 29 * 60), secret, now).ok).toBe(true));
  it("rejects missing / malformed headers", () => {
    expect(verifySignature(body, null, secret, now).ok).toBe(false);
    expect(verifySignature(body, "garbage", secret, now).ok).toBe(false);
  });
});

describe("field parsing", () => {
  it("normalizes outcomes", () => {
    expect(normalizeOutcome("Visit Booked")).toBe("visit_booked");
    expect(normalizeOutcome("callback-requested")).toBe("callback_requested");
    expect(normalizeOutcome("maybe")).toBeNull();
    expect(normalizeOutcome(null)).toBeNull();
  });
  it("parses scores", () => {
    expect(parseScore("4")).toBe(4);
    expect(parseScore(9)).toBe(5);
    expect(parseScore("n/a")).toBeNull();
  });
});
