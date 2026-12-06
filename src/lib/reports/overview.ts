// Overview dashboard numbers for one org. Works with the user's client (RLS) or the admin client.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatInTimeZone } from "date-fns-tz";
import { TZ, addDays } from "@/lib/time";

export type OverviewFilters = { project?: string; from: string; to: string }; // yyyy-MM-dd (IST)

export function defaultRange(now = new Date()) {
  const to = formatInTimeZone(now, TZ, "yyyy-MM-dd");
  return { from: addDays(to, -29), to };
}

export async function loadOverview(db: SupabaseClient, orgId: string, f: OverviewFilters) {
  const fromIso = new Date(`${f.from}T00:00:00+05:30`).toISOString();
  const toIso = new Date(`${f.to}T23:59:59.999+05:30`).toISOString();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scoped = (q: any) => (f.project ? q.eq("project_id", f.project) : q);

  const [leadsRes, callsRes, visitsRes, hotRes] = await Promise.all([
    scoped(db.from("leads").select("id, created_at, first_called_at, lead_score").eq("org_id", orgId))
      .gte("created_at", fromIso).lte("created_at", toIso).limit(20000),
    scoped(db.from("calls").select("status, outcome, duration_secs, elevenlabs_conversation_id").eq("org_id", orgId))
      .gte("created_at", fromIso).lte("created_at", toIso).limit(20000),
    scoped(db.from("site_visits").select("created_at, status").eq("org_id", orgId))
      .gte("created_at", fromIso).lte("created_at", toIso).limit(20000),
    scoped(db.from("leads").select("id, name, phone, lead_score, status, projects(name), site_visits(status)").eq("org_id", orgId))
      .gte("lead_score", 4).not("status", "in", "(do_not_call,not_interested)")
      .order("lead_score", { ascending: false }).order("created_at", { ascending: false }).limit(30),
  ]);
  const leads = (leadsRes.data ?? []) as { id: string; created_at: string; first_called_at: string | null; lead_score: number | null }[];
  const calls = (callsRes.data ?? []) as { status: string; outcome: string | null; duration_secs: number | null; elevenlabs_conversation_id: string | null }[];
  const visits = (visitsRes.data ?? []) as { created_at: string; status: string }[];

  const placed = calls.filter((c) => c.elevenlabs_conversation_id || c.status === "done");
  const connected = calls.filter((c) => c.status === "done" && c.outcome && c.outcome !== "no_conversation");
  const shown = visits.filter((v) => v.status === "done").length;
  const noShow = visits.filter((v) => v.status === "no_show").length;
  const firstCallDelays = leads
    .filter((l) => l.first_called_at)
    .map((l) => (new Date(l.first_called_at!).getTime() - new Date(l.created_at).getTime()) / 1000);
  const avgFirstCallSecs = firstCallDelays.length ? firstCallDelays.reduce((a, b) => a + b, 0) / firstCallDelays.length : null;
  const minutes = calls.reduce((n, c) => n + (c.duration_secs ?? 0), 0) / 60;

  // Per-day series, every day in range present (zero-filled).
  const days: string[] = [];
  for (let d = f.from; d <= f.to && days.length < 400; d = addDays(d, 1)) days.push(d);
  const dayOf = (iso: string) => formatInTimeZone(new Date(iso), TZ, "yyyy-MM-dd");
  const perDay = new Map(days.map((d) => [d, { day: d, leads: 0, visits: 0 }]));
  leads.forEach((l) => { const r = perDay.get(dayOf(l.created_at)); if (r) r.leads++; });
  visits.forEach((v) => { const r = perDay.get(dayOf(v.created_at)); if (r) r.visits++; });

  const outcomeCounts = new Map<string, number>();
  calls.forEach((c) => {
    const k = c.outcome ?? (c.status === "failed" ? "not_connected" : "in_progress");
    outcomeCounts.set(k, (outcomeCounts.get(k) ?? 0) + 1);
  });

  const scoreDist = [1, 2, 3, 4, 5].map((s) => ({ score: String(s), leads: leads.filter((l) => l.lead_score === s).length }));

  type Hot = { id: string; name: string | null; phone: string; lead_score: number; status: string; projects: { name: string } | null; site_visits: { status: string }[] };
  const hot = ((hotRes.data ?? []) as unknown as Hot[]).filter((l) => !l.site_visits?.some((v) => v.status === "done")).slice(0, 10);

  return {
    kpis: {
      leads: leads.length,
      calls: placed.length,
      connectRate: placed.length ? connected.length / placed.length : null,
      visits: visits.length,
      showUpRate: shown + noShow ? shown / (shown + noShow) : null,
      avgFirstCallSecs,
      minutes: Math.round(minutes),
    },
    perDay: [...perDay.values()],
    outcomes: [...outcomeCounts.entries()].map(([outcome, count]) => ({ outcome: outcome.replace(/_/g, " "), count })).sort((a, b) => b.count - a.count),
    scoreDist,
    hot,
  };
}

export type Overview = Awaited<ReturnType<typeof loadOverview>>;
