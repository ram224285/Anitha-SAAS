// Display helpers: Indian number system (lakhs/crores) and IST dates.
import { formatInTimeZone } from "date-fns-tz";

export const TZ = "Asia/Kolkata";

const inNumber = new Intl.NumberFormat("en-IN");

/** 1234567 -> "12,34,567" */
export function formatNumber(n: number | null | undefined): string {
  return inNumber.format(n ?? 0);
}

/** 2500000 -> "₹25 L", 12500000 -> "₹1.25 Cr" */
export function formatINR(n: number | null | undefined): string {
  const v = n ?? 0;
  if (v >= 1e7) return `₹${trim(v / 1e7)} Cr`;
  if (v >= 1e5) return `₹${trim(v / 1e5)} L`;
  return `₹${inNumber.format(v)}`;
}

function trim(n: number) {
  return n.toFixed(2).replace(/\.?0+$/, "");
}

export function formatDateTime(d: string | Date | null | undefined): string {
  if (!d) return "—";
  return formatInTimeZone(new Date(d), TZ, "d MMM yyyy, h:mm a");
}

export function formatDate(d: string | Date | null | undefined): string {
  if (!d) return "—";
  return formatInTimeZone(new Date(d), TZ, "d MMM yyyy");
}

export function formatDuration(secs: number | null | undefined): string {
  if (!secs) return "—";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m ? `${m}m ${s.toString().padStart(2, "0")}s` : `${s}s`;
}

export function percent(part: number, whole: number): string {
  if (!whole) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}
