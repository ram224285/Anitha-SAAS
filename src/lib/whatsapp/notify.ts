// What we send on WhatsApp, and when.
import "server-only";
import { formatInTimeZone } from "date-fns-tz";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendTemplate } from "@/lib/whatsapp/client";
import { normalizeIndianMobile, formatPhone } from "@/lib/phone";
import { TZ } from "@/lib/time";
import type { Lead, Organization, Project, SiteVisit } from "@/lib/types";

function visitWhen(v: Pick<SiteVisit, "scheduled_at" | "raw_text">) {
  return v.scheduled_at ? formatInTimeZone(new Date(v.scheduled_at), TZ, "EEE, d MMM, h:mm a") : v.raw_text ?? "to be confirmed";
}

function locationOf(p: Project) {
  return p.maps_url || [p.locality, p.city].filter(Boolean).join(", ") || p.name;
}

/** Buyer confirmation + RM alert when a visit is booked. */
export async function notifyVisitBooked(visitId: string, fields: Record<string, string | null> = {}) {
  const db = createAdminClient();
  const { data: visit } = await db.from("site_visits").select("*").eq("id", visitId).single<SiteVisit>();
  if (!visit) return;
  const [{ data: lead }, { data: project }] = await Promise.all([
    db.from("leads").select("*").eq("id", visit.lead_id).single<Lead>(),
    db.from("projects").select("*").eq("id", visit.project_id).single<Project>(),
  ]);
  if (!lead || !project) return;
  const when = visitWhen(visit);
  const buyer = lead.name || fields.lead_name || "there";

  await sendTemplate({
    orgId: visit.org_id,
    to: lead.phone,
    template: "visit_confirmation",
    params: [buyer, project.name, when, locationOf(project), project.rm_name || "our relationship manager"],
    leadId: lead.id,
    siteVisitId: visit.id,
    dedupeKey: `visit_confirmation:${visit.id}`,
  });

  const rmPhone = normalizeIndianMobile(project.rm_phone);
  if (rmPhone) {
    await sendTemplate({
      orgId: visit.org_id,
      to: rmPhone,
      template: "rm_visit_alert",
      params: [project.name, buyer, formatPhone(lead.phone), fields.budget || "not shared", fields.configuration || "not shared", when],
      leadId: lead.id,
      siteVisitId: visit.id,
      dedupeKey: `rm_visit_alert:${visit.id}`,
    });
  }
}

export async function sendBrochure(lead: Lead, project: Project) {
  await sendTemplate({
    orgId: lead.org_id,
    to: lead.phone,
    template: "project_brochure",
    params: [
      lead.name || "there",
      project.name,
      project.brochure_url || project.maps_url || "our team will share it shortly",
      project.rm_name || "our team",
      formatPhone(project.rm_phone) || "this number",
    ],
    leadId: lead.id,
    dedupeKey: `project_brochure:${lead.id}:${project.id}`,
  });
}

/**
 * Day-before and 2-hours-before reminders. Safe to run every 15 minutes:
 * each reminder has its own dedupe key, so it is sent once.
 */
export async function sendVisitReminders(now = new Date()) {
  const db = createAdminClient();
  const in24h = new Date(now.getTime() + 24 * 3600_000).toISOString();
  const { data: visits } = await db
    .from("site_visits")
    .select("*, leads(*), projects(*)")
    .in("status", ["booked", "confirmed"])
    .gt("scheduled_at", now.toISOString())
    .lte("scheduled_at", in24h);

  let sent = 0;
  for (const v of (visits ?? []) as (SiteVisit & { leads: Lead; projects: Project })[]) {
    if (!v.leads || !v.projects || v.leads.status === "do_not_call") continue;
    const msUntil = new Date(v.scheduled_at!).getTime() - now.getTime();
    const kind = msUntil <= 2 * 3600_000 ? "2h" : msUntil > 2.25 * 3600_000 ? "day_before" : null;
    if (!kind) continue;
    const sameDay =
      formatInTimeZone(now, TZ, "yyyy-MM-dd") === formatInTimeZone(new Date(v.scheduled_at!), TZ, "yyyy-MM-dd");
    const r = await sendTemplate({
      orgId: v.org_id,
      to: v.leads.phone,
      template: "visit_reminder",
      params: [
        v.leads.name || "there",
        v.projects.name,
        sameDay ? "today" : "tomorrow",
        formatInTimeZone(new Date(v.scheduled_at!), TZ, "h:mm a"),
        locationOf(v.projects),
        v.projects.rm_name || "our relationship manager",
      ],
      leadId: v.lead_id,
      siteVisitId: v.id,
      dedupeKey: `visit_reminder_${kind}:${v.id}`,
    });
    if (r === "sent" || r === "skipped") sent++;
  }
  return { checked: visits?.length ?? 0, sent };
}

/** 8 pm IST daily summary to each org owner's WhatsApp. */
export async function sendDailySummaries(now = new Date()) {
  const db = createAdminClient();
  const day = formatInTimeZone(now, TZ, "yyyy-MM-dd");
  const from = new Date(`${day}T00:00:00+05:30`).toISOString();
  const { data: orgs } = await db.from("organizations").select("*").eq("status", "active").not("owner_whatsapp", "is", null);

  let sent = 0;
  for (const org of (orgs ?? []) as Organization[]) {
    const to = normalizeIndianMobile(org.owner_whatsapp);
    if (!to) continue;
    const count = async (table: string) =>
      (await db.from(table).select("id", { count: "exact", head: true }).eq("org_id", org.id).gte("created_at", from)).count ?? 0;
    const [leads, calls, visits] = await Promise.all([count("leads"), count("calls"), count("site_visits")]);
    const r = await sendTemplate({
      orgId: org.id,
      to,
      template: "daily_summary",
      params: [org.name, formatInTimeZone(now, TZ, "d MMM yyyy"), String(leads), String(calls), String(visits)],
      dedupeKey: `daily_summary:${org.id}:${day}`,
    });
    if (r === "sent" || r === "skipped") sent++;
  }
  return { orgs: orgs?.length ?? 0, sent };
}
