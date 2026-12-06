import { describe, expect, it } from "vitest";
import { isInsideWindow, nextWindowOpen, retryAt, parseSpokenDateTime } from "@/lib/time";
import { formatInTimeZone } from "date-fns-tz";

const ist = (d: Date | null) => (d ? formatInTimeZone(d, "Asia/Kolkata", "EEE yyyy-MM-dd HH:mm") : null);
const at = (s: string) => new Date(`${s}+05:30`); // IST wall time
const W = { calling_start: "10:00:00", calling_end: "19:00:00" };

describe("calling window", () => {
  it("inside / outside", () => {
    expect(isInsideWindow(W, at("2026-12-07T10:00:00"))).toBe(true);
    expect(isInsideWindow(W, at("2026-12-07T18:59:00"))).toBe(true);
    expect(isInsideWindow(W, at("2026-12-07T19:00:00"))).toBe(false);
    expect(isInsideWindow(W, at("2026-12-07T09:30:00"))).toBe(false);
  });
  it("is clamped to 09:00-21:00 even if the project says otherwise", () => {
    const wide = { calling_start: "07:00", calling_end: "23:00" };
    expect(isInsideWindow(wide, at("2026-12-07T08:00:00"))).toBe(false);
    expect(isInsideWindow(wide, at("2026-12-07T21:30:00"))).toBe(false);
    expect(isInsideWindow(wide, at("2026-12-07T20:30:00"))).toBe(true);
  });
  it("next window open", () => {
    expect(ist(nextWindowOpen(W, at("2026-12-07T08:00:00")))).toBe("Mon 2026-12-07 10:00");
    expect(ist(nextWindowOpen(W, at("2026-12-07T20:00:00")))).toBe("Tue 2026-12-08 10:00");
    expect(ist(nextWindowOpen(W, at("2026-12-07T12:00:00")))).toBe("Mon 2026-12-07 12:00");
  });
  it("retry is 2h later and inside the window", () => {
    expect(ist(retryAt(W, at("2026-12-07T12:00:00")))).toBe("Mon 2026-12-07 14:00");
    expect(ist(retryAt(W, at("2026-12-07T18:00:00")))).toBe("Tue 2026-12-08 10:00");
  });
});

describe("parseSpokenDateTime", () => {
  const now = at("2026-12-07T15:00:00"); // Monday 3 pm IST
  it.each([
    ["Saturday 11 am", "Sat 2026-12-12 11:00"],
    ["saturday at 11:30 AM", "Sat 2026-12-12 11:30"],
    ["Sunday 4pm", "Sun 2026-12-13 16:00"],
    ["tomorrow evening", "Tue 2026-12-08 18:00"],
    ["tomorrow at 4", "Tue 2026-12-08 16:00"],
    ["day after tomorrow 10 am", "Wed 2026-12-09 10:00"],
    ["15th December 11am", "Tue 2026-12-15 11:00"],
    ["Dec 20 at 5 pm", "Sun 2026-12-20 17:00"],
    ["20/12 4.30 pm", "Sun 2026-12-20 16:30"],
    ["this weekend", "Sat 2026-12-12 11:00"],
    ["next monday 12 noon", "Mon 2026-12-14 12:00"],
    ["monday 11 am", "Mon 2026-12-14 11:00"], // today, but already past -> next week
    ["monday 5 pm", "Mon 2026-12-07 17:00"], // today, still ahead
    ["6 pm", "Mon 2026-12-07 18:00"],
    ["10 am", "Tue 2026-12-08 10:00"],
    ["5 January", "Tue 2027-01-05 11:00"],
    ["2026-12-19T11:00:00", "Sat 2026-12-19 11:00"],
    ["2026-12-19T05:30:00Z", "Sat 2026-12-19 11:00"],
  ])("%s", (text, expected) => expect(ist(parseSpokenDateTime(text, now))).toBe(expected));

  it("relative times", () => {
    expect(ist(parseSpokenDateTime("in 2 hours", now))).toBe("Mon 2026-12-07 17:00");
    expect(ist(parseSpokenDateTime("after half an hour", now))).toBe("Mon 2026-12-07 15:30");
  });
  it("returns null for nothing useful", () => {
    expect(parseSpokenDateTime("whenever", now)).toBeNull();
    expect(parseSpokenDateTime("", now)).toBeNull();
    expect(parseSpokenDateTime(null, now)).toBeNull();
  });
});
