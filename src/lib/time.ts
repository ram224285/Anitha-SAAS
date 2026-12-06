// Business time logic. All business rules run in Asia/Kolkata; values are stored as UTC Dates.
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const TZ = "Asia/Kolkata";
export const HARD_START = "09:00";
export const HARD_END = "21:00";
export const RETRY_GAP_MS = 2 * 60 * 60 * 1000;
export const MAX_ATTEMPTS = 3;

export type CallingWindow = { calling_start: string; calling_end: string };

/** "10:00:00" -> minutes since midnight */
function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

/** The window actually used: project window clamped to 09:00–21:00 IST. */
export function effectiveWindow(w: CallingWindow) {
  const start = Math.max(toMinutes(w.calling_start || "10:00"), toMinutes(HARD_START));
  const end = Math.min(toMinutes(w.calling_end || "19:00"), toMinutes(HARD_END));
  return { start, end };
}

/** IST calendar date ("yyyy-MM-dd") and minutes-since-midnight for a moment. */
export function istParts(d: Date) {
  const date = formatInTimeZone(d, TZ, "yyyy-MM-dd");
  const [h, m] = formatInTimeZone(d, TZ, "HH:mm").split(":").map(Number);
  const dow = Number(formatInTimeZone(d, TZ, "i")) % 7; // 0 = Sunday
  return { date, minutes: h * 60 + m, dow };
}

/** Builds a UTC Date from an IST wall-clock date + minutes. */
export function istDate(date: string, minutes: number): Date {
  return fromZonedTime(`${date}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00`, TZ);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isInsideWindow(w: CallingWindow, at: Date = new Date()): boolean {
  const { start, end } = effectiveWindow(w);
  const { minutes } = istParts(at);
  return minutes >= start && minutes < end;
}

/** `from` itself if inside the window, otherwise the next moment the window opens. */
export function nextWindowOpen(w: CallingWindow, from: Date = new Date()): Date {
  if (isInsideWindow(w, from)) return from;
  const { start } = effectiveWindow(w);
  const { date, minutes } = istParts(from);
  return minutes < start ? istDate(date, start) : istDate(addDays(date, 1), start);
}

/** Next retry: at least 2 hours later, and inside the calling window. */
export function retryAt(w: CallingWindow, from: Date = new Date()): Date {
  return nextWindowOpen(w, new Date(from.getTime() + RETRY_GAP_MS));
}

// ------------------------------------------------------------------ spoken date parsing

const WEEKDAYS: [RegExp, number][] = [
  [/\b(sunday|sun)\b/, 0],
  [/\b(monday|mon)\b/, 1],
  [/\b(tuesday|tues|tue)\b/, 2],
  [/\b(wednesday|wed)\b/, 3],
  [/\b(thursday|thurs|thur|thu)\b/, 4],
  [/\b(friday|fri)\b/, 5],
  [/\b(saturday|sat)\b/, 6],
];

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const WORD_NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, half: 0.5 };

function parseTime(s: string): number | null {
  // 11 am, 11:30am, 4.30 p.m., 16:00
  let m = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)/.exec(s);
  if (m) {
    let h = Number(m[1]) % 12;
    if (m[3].startsWith("p")) h += 12;
    return h * 60 + Number(m[2] ?? 0);
  }
  m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /\b(?:at|around|by|after)\s+(\d{1,2})(?:[:.](\d{2}))?\b(?!\s*(?:st|nd|rd|th|\/|-))/.exec(s);
  if (m) {
    let h = Number(m[1]);
    if (h >= 1 && h <= 7) h += 12; // "at 4" in a sales call means 4 pm
    return h * 60 + Number(m[2] ?? 0);
  }
  if (/\bnoon\b/.test(s)) return 12 * 60;
  if (/\bmorning\b/.test(s)) return 11 * 60;
  if (/\bafternoon\b/.test(s)) return 15 * 60;
  if (/\bevening\b/.test(s)) return 18 * 60;
  if (/\b(tonight|night)\b/.test(s)) return 19 * 60;
  return null;
}

function parseDate(s: string, today: string, todayDow: number): { date: string; explicitDay: boolean } | null {
  if (/\bday after tomorrow\b/.test(s)) return { date: addDays(today, 2), explicitDay: true };
  if (/\b(tomorrow|tmrw|tmr)\b/.test(s)) return { date: addDays(today, 1), explicitDay: true };
  if (/\b(today|tonight)\b/.test(s)) return { date: today, explicitDay: true };

  const year = Number(today.slice(0, 4));
  const pick = (mon: number, day: number) => {
    let d = `${year}-${pad(mon)}-${pad(day)}`;
    if (d < today) d = `${year + 1}-${pad(mon)}-${pad(day)}`;
    return { date: d, explicitDay: true };
  };

  // 15th December / 15 dec / 15th of dec
  let m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MONTH_RE}\\b`).exec(s);
  if (m) return pick(MONTHS.indexOf(m[2].slice(0, 3)) + 1, Number(m[1]));
  // December 15 / dec 15th
  m = new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`).exec(s);
  if (m) return pick(MONTHS.indexOf(m[1].slice(0, 3)) + 1, Number(m[2]));
  // 15/12 or 15-12-2026 (Indian day/month order)
  m = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/.exec(s);
  if (m && Number(m[2]) <= 12 && Number(m[1]) <= 31) {
    if (m[3]) {
      const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      return { date: `${y}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`, explicitDay: true };
    }
    return pick(Number(m[2]), Number(m[1]));
  }

  if (/\bweekend\b/.test(s)) s = `${s} saturday`;
  for (const [re, dow] of WEEKDAYS) {
    if (re.test(s)) {
      let ahead = (dow - todayDow + 7) % 7;
      if (ahead === 0 && /\bnext\b/.test(s)) ahead = 7;
      return { date: addDays(today, ahead), explicitDay: ahead !== 0 };
    }
  }
  return null;
}

/**
 * Parses what a buyer said ("Saturday 11 am", "tomorrow evening", "15th Dec 4pm", "in 2 hours")
 * into the next matching moment in IST. Returns null if nothing usable is found.
 */
export function parseSpokenDateTime(
  text: string | null | undefined,
  now: Date = new Date(),
  defaultMinutes = 11 * 60,
): Date | null {
  if (!text) return null;
  const s = text.toLowerCase().replace(/\s+/g, " ").trim();
  if (!s) return null;

  // ISO timestamps (the agent sometimes returns these)
  if (/^\d{4}-\d{2}-\d{2}t\d{2}:\d{2}/.test(s)) {
    const hasZone = /(z|[+-]\d{2}:?\d{2})$/.test(s);
    const d = hasZone ? new Date(text) : fromZonedTime(text, TZ);
    return isNaN(d.getTime()) ? null : d;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return istDate(s, defaultMinutes);

  // Relative: "in 2 hours", "after 30 minutes", "in an hour"
  const rel = /\b(?:in|after)\s+(\d+|an?|one|two|three|four|five|half an?)\s*(hours?|hrs?|minutes?|mins?)\b/.exec(s);
  if (rel) {
    const n = /^\d+$/.test(rel[1]) ? Number(rel[1]) : WORD_NUM[rel[1].split(" ")[0]] ?? 1;
    const ms = rel[2].startsWith("h") ? n * 3600_000 : n * 60_000;
    return new Date(now.getTime() + ms);
  }

  const { date: today, minutes: nowMin, dow } = istParts(now);
  const time = parseTime(s);
  const day = parseDate(s, today, dow);
  if (time == null && !day) return null;

  const minutes = time ?? defaultMinutes;
  if (day) {
    // Weekday named that is today, but time already passed -> next week
    if (!day.explicitDay && day.date === today && minutes <= nowMin) {
      return istDate(addDays(today, 7), minutes);
    }
    return istDate(day.date, minutes);
  }
  // Only a time: today if still ahead, else tomorrow
  return istDate(minutes > nowMin ? today : addDays(today, 1), minutes);
}
