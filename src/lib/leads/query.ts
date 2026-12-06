// Shared lead filters for the Leads page and CSV export.
import type { SupabaseClient } from "@supabase/supabase-js";

export type LeadFilters = {
  q?: string;
  status?: string;
  project?: string;
  source?: string;
  from?: string; // yyyy-MM-dd (IST)
  to?: string;
};

export function readLeadFilters(sp: Record<string, string | string[] | undefined>): LeadFilters {
  const one = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : undefined);
  return { q: one("q"), status: one("status"), project: one("project"), source: one("source"), from: one("from"), to: one("to") };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyLeadFilters<T extends { eq: any; gte: any; lte: any; or: any }>(query: T, f: LeadFilters): T {
  let q = query;
  if (f.status) q = q.eq("status", f.status);
  if (f.project) q = q.eq("project_id", f.project);
  if (f.source) q = q.eq("source", f.source);
  if (f.from) q = q.gte("created_at", `${f.from}T00:00:00+05:30`);
  if (f.to) q = q.lte("created_at", `${f.to}T23:59:59+05:30`);
  if (f.q) {
    const term = f.q.replace(/[%,()*]/g, " ").trim();
    const digits = term.replace(/\D/g, "");
    const parts = [`name.ilike.%${term}%`, `email.ilike.%${term}%`];
    if (digits.length >= 4) parts.push(`phone.like.%${digits.slice(-10)}%`);
    q = q.or(parts.join(","));
  }
  return q;
}

export async function distinctSources(db: SupabaseClient): Promise<string[]> {
  const { data } = await db.from("leads").select("source").not("source", "is", null).limit(1000);
  return [...new Set((data ?? []).map((r) => r.source as string))].sort();
}
