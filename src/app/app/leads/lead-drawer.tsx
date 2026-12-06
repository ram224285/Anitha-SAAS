import Link from "next/link";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge, ScoreBadge } from "@/components/status-badge";
import { CallDetails } from "@/components/call-details";
import { formatDateTime } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { CallNowButton, LeadEditForm } from "./lead-actions";
import type { Call, Lead, SiteVisit } from "@/lib/types";

export async function LeadDrawer({ leadId, closeHref, canEdit }: { leadId: string; closeHref: string; canEdit: boolean }) {
  const supabase = await createClient();
  const [{ data: lead }, { data: calls }, { data: visits }] = await Promise.all([
    supabase.from("leads").select("*, projects(name)").eq("id", leadId).maybeSingle<Lead & { projects: { name: string } | null }>(),
    supabase.from("calls").select("*").eq("lead_id", leadId).order("created_at", { ascending: false }),
    supabase.from("site_visits").select("*").eq("lead_id", leadId).order("created_at", { ascending: false }),
  ]);
  if (!lead) return null;

  return (
    <>
      <Link href={closeHref} className="fixed inset-0 z-40 bg-black/20" aria-label="Close" scroll={false} />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col overflow-y-auto bg-slate-50 shadow-xl">
        <div className="sticky top-0 flex items-start justify-between border-b bg-white p-5">
          <div>
            <h2 className="text-lg font-semibold">{lead.name || "Unnamed lead"}</h2>
            <p className="text-sm text-muted-foreground">{formatPhone(lead.phone)}{lead.email ? ` · ${lead.email}` : ""}</p>
            <div className="mt-2 flex items-center gap-2"><StatusBadge status={lead.status} /><ScoreBadge score={lead.lead_score} /></div>
          </div>
          <Link href={closeHref} scroll={false} className="rounded-md p-1 hover:bg-slate-100"><X className="size-5" /></Link>
        </div>
        <div className="space-y-6 p-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Project</dt><dd>{lead.projects?.name ?? "—"}</dd>
            <dt className="text-muted-foreground">Source</dt><dd>{lead.source ?? "—"}</dd>
            <dt className="text-muted-foreground">Consent</dt><dd>{lead.consent ? "Yes" : "No"}</dd>
            <dt className="text-muted-foreground">Attempts</dt><dd>{lead.attempts} / 3</dd>
            <dt className="text-muted-foreground">Next attempt</dt><dd>{formatDateTime(lead.next_attempt_at)}</dd>
            <dt className="text-muted-foreground">Created</dt><dd>{formatDateTime(lead.created_at)}</dd>
          </dl>

          {canEdit && (
            <section className="space-y-3 rounded-lg border bg-white p-4">
              <CallNowButton leadId={lead.id} />
              <LeadEditForm lead={lead} />
            </section>
          )}

          {(visits as SiteVisit[] | null)?.length ? (
            <section className="space-y-2">
              <h3 className="font-medium">Site visits</h3>
              {(visits as SiteVisit[]).map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded-lg border bg-white p-3 text-sm">
                  <span>{formatDateTime(v.scheduled_at)} <span className="text-muted-foreground">(&ldquo;{v.raw_text}&rdquo;)</span></span>
                  <StatusBadge status={v.status} />
                </div>
              ))}
            </section>
          ) : null}

          <section className="space-y-3">
            <h3 className="font-medium">Call timeline</h3>
            {(calls as Call[] | null)?.length ? (
              (calls as Call[]).map((c) => <CallDetails key={c.id} call={c} />)
            ) : (
              <p className="text-sm text-muted-foreground">No calls yet.</p>
            )}
          </section>
        </div>
      </aside>
    </>
  );
}
