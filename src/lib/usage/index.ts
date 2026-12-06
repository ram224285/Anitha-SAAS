import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatInTimeZone } from "date-fns-tz";
import { TZ } from "@/lib/time";

/** Start of the current month in IST, as a UTC ISO string. */
export function monthStart(now = new Date()): string {
  return new Date(`${formatInTimeZone(now, TZ, "yyyy-MM")}-01T00:00:00+05:30`).toISOString();
}

export async function minutesThisMonth(db: SupabaseClient, orgId: string): Promise<number> {
  const { data } = await db.from("calls").select("duration_secs").eq("org_id", orgId).gte("created_at", monthStart());
  const secs = (data ?? []).reduce((n, r) => n + (r.duration_secs ?? 0), 0);
  return Math.round((secs / 60) * 10) / 10;
}

export const PLAN_MINUTES: Record<string, number> = { pilot: 1000, growth: 3000, scale: 10000 };

/** Current IST month as [from, to) for org_usage. */
export function currentMonthRange(now = new Date()) {
  return { p_from: monthStart(now), p_to: new Date(now.getTime() + 86400_000).toISOString() };
}
