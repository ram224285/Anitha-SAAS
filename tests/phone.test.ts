import { describe, expect, it } from "vitest";
import { normalizeIndianMobile, formatPhone } from "@/lib/phone";

describe("normalizeIndianMobile", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["0091-98765-43210", "+919876543210"],
    ["(987) 654-3210", "+919876543210"],
  ])("%s -> %s", (input, out) => expect(normalizeIndianMobile(input)).toBe(out));

  it.each(["12345", "5876543210", "+1 415 555 0100", "", "98765432101"])("rejects %s", (input) =>
    expect(normalizeIndianMobile(input)).toBeNull(),
  );

  it("formats for display", () => expect(formatPhone("+919876543210")).toBe("+91 98765 43210"));
});
