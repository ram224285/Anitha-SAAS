import Link from "next/link";
import { requireSession, isOwner, canWrite } from "@/lib/auth";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { minutesThisMonth } from "@/lib/usage";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatNumber } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { NewIntakeKeyForm, OrgForm, SuppressionForm } from "./forms";
import { removeSuppression, revokeIntakeKey } from "./actions";

export const metadata = { title: "Settings" };
const TABS = ["general", "intake", "suppression", "usage"] as const;

export default async function SettingsPage({ searchParams }: PageProps<"/app/settings">) {
  const s = await requireSession();
  const { tab: tabParam } = await searchParams;
  const tab = TABS.includes(tabParam as (typeof TABS)[number]) ? (tabParam as (typeof TABS)[number]) : "general";
  const supabase = await createClient();

  return (
    <>
      <PageHeader title="Settings" />
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <Link key={t} href={`/app/settings?tab=${t}`} className={cn("border-b-2 px-3 py-2 text-sm capitalize", tab === t ? "border-primary font-medium" : "border-transparent text-muted-foreground")}>
            {t === "intake" ? "Intake API" : t === "suppression" ? "Do-not-call list" : t}
          </Link>
        ))}
      </nav>

      {tab === "general" && (
        <Card>
          <CardHeader><CardTitle>Organization</CardTitle></CardHeader>
          <CardContent><OrgForm name={s.org.name} ownerWhatsapp={s.org.owner_whatsapp ?? ""} readOnly={!isOwner(s.profile.role)} /></CardContent>
        </Card>
      )}

      {tab === "intake" && <IntakeTab orgId={s.org.id} owner={isOwner(s.profile.role)} supabase={supabase} />}
      {tab === "suppression" && <SuppressionTab orgId={s.org.id} editable={canWrite(s.profile.role)} supabase={supabase} />}
      {tab === "usage" && <UsageTab orgId={s.org.id} limit={s.org.monthly_minutes_limit} plan={s.org.plan} supabase={supabase} />}
    </>
  );
}

type Db = Awaited<ReturnType<typeof createClient>>;

async function IntakeTab({ orgId, owner, supabase }: { orgId: string; owner: boolean; supabase: Db }) {
  const [{ data: projects }, { data: keys }] = await Promise.all([
    supabase.from("projects").select("id, name").eq("org_id", orgId).order("name"),
    supabase.from("intake_keys").select("*, projects(name)").eq("org_id", orgId).order("created_at", { ascending: false }),
  ]);
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Lead intake API</CardTitle>
          <CardDescription>Send leads from your website, Facebook/Google lead forms (via Zapier/Make) or portals. They are called within 60 seconds inside the calling window.</CardDescription>
        </CardHeader>
        <CardContent>
          {owner ? (projects?.length ? <NewIntakeKeyForm projects={projects} appUrl={env.appUrl()} /> : <p className="text-sm text-muted-foreground">Create a project first.</p>) : <p className="text-sm text-muted-foreground">Only the owner can create keys.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Keys</CardTitle></CardHeader>
        <CardContent className="divide-y">
          {!keys?.length && <p className="text-sm text-muted-foreground">No keys yet.</p>}
          {keys?.map((k) => (
            <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <div className="font-medium">{k.label || "Untitled"} <span className="font-mono text-xs text-muted-foreground">{k.key_prefix}…</span></div>
                <div className="text-xs text-muted-foreground">{k.projects?.name} · created {formatDateTime(k.created_at)}</div>
              </div>
              {k.revoked_at ? (
                <span className="text-xs text-rose-600">Revoked</span>
              ) : owner ? (
                <form action={revokeIntakeKey.bind(null, k.id)}><Button variant="destructive" size="sm">Revoke</Button></form>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

async function SuppressionTab({ orgId, editable, supabase }: { orgId: string; editable: boolean; supabase: Db }) {
  const { data } = await supabase.from("suppression_list").select("*").eq("org_id", orgId).order("created_at", { ascending: false }).limit(500);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Do-not-call list</CardTitle>
        <CardDescription>Numbers here are never called. Buyers who ask not to be called on an AI call are added automatically.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {editable && <SuppressionForm />}
        <div className="divide-y">
          {data?.map((r) => (
            <div key={r.id} className="flex items-center justify-between py-2 text-sm">
              <div><span className="font-medium">{formatPhone(r.phone)}</span> <span className="text-muted-foreground">· {r.reason}</span></div>
              {editable && <form action={removeSuppression.bind(null, r.id)}><Button variant="ghost" size="sm">Remove</Button></form>}
            </div>
          ))}
          {!data?.length && <p className="text-sm text-muted-foreground">The list is empty.</p>}
        </div>
      </CardContent>
    </Card>
  );
}

async function UsageTab({ orgId, limit, plan, supabase }: { orgId: string; limit: number; plan: string; supabase: Db }) {
  const used = await minutesThisMonth(supabase, orgId);
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <Card>
      <CardHeader><CardTitle>Usage this month</CardTitle><CardDescription className="capitalize">{plan} plan</CardDescription></CardHeader>
      <CardContent className="space-y-3">
        <div className="text-3xl font-semibold">{formatNumber(used)} <span className="text-base font-normal text-muted-foreground">/ {formatNumber(limit)} minutes</span></div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
          <div className={cn("h-full", pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${pct}%` }} />
        </div>
        {pct >= 80 && (
          <p className={cn("rounded-md px-3 py-2 text-sm", pct >= 100 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800")}>
            {pct >= 100 ? "You have used all minutes in your plan this month." : `You have used ${pct}% of your monthly minutes.`} Contact us to upgrade.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
