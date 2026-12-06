import Link from "next/link";
import { Download } from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import { requireSession, canWrite } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { TZ, addDays } from "@/lib/time";
import { cn } from "@/lib/utils";
import { VISIT_STATUSES, type SiteVisit } from "@/lib/types";
import { rescheduleVisit, setVisitStatus } from "./actions";

export const metadata = { title: "Site visits" };
type Row = SiteVisit & { leads: { id: string; name: string | null; phone: string } | null; projects: { name: string } | null };

export default async function VisitsPage({ searchParams }: PageProps<"/app/visits">) {
  const s = await requireSession();
  const sp = await searchParams;
  const view = sp.view === "calendar" ? "calendar" : "list";
  const status = typeof sp.status === "string" ? sp.status : "";
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : formatInTimeZone(new Date(), TZ, "yyyy-MM");
  const supabase = await createClient();

  let q = supabase.from("site_visits").select("*, leads(id, name, phone), projects(name)").eq("org_id", s.org.id);
  if (view === "calendar") {
    const start = `${month}-01`;
    const nextMonth = addDays(`${month}-28`, 7).slice(0, 7);
    q = q.gte("scheduled_at", `${start}T00:00:00+05:30`).lt("scheduled_at", `${nextMonth}-01T00:00:00+05:30`).order("scheduled_at");
  } else {
    if (status) q = q.eq("status", status);
    q = q.order("scheduled_at", { ascending: true, nullsFirst: true }).limit(200);
  }
  const { data } = await q;
  const visits = (data ?? []) as Row[];
  const editable = canWrite(s.profile.role);

  return (
    <>
      <PageHeader title="Site visits" description="Booked by Anika on calls. Update the status after each visit.">
        <a href="/api/export/visits" className={buttonVariants({ variant: "outline" })}><Download /> Export CSV</a>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href="/app/visits" className={buttonVariants({ variant: view === "list" ? "default" : "outline", size: "sm" })}>List</Link>
        <Link href="/app/visits?view=calendar" className={buttonVariants({ variant: view === "calendar" ? "default" : "outline", size: "sm" })}>Calendar</Link>
        {view === "list" && (
          <form action="/app/visits" className="ml-auto flex gap-2">
            <NativeSelect name="status" defaultValue={status} className="w-auto">
              <option value="">All statuses</option>
              {VISIT_STATUSES.map((v) => <option key={v} value={v}>{v.replace("_", " ")}</option>)}
            </NativeSelect>
            <Button size="sm" variant="secondary" type="submit">Filter</Button>
          </form>
        )}
      </div>
      {view === "list" ? <VisitList visits={visits} editable={editable} /> : <Calendar visits={visits} month={month} />}
    </>
  );
}

function VisitList({ visits, editable }: { visits: Row[]; editable: boolean }) {
  if (!visits.length) return <p className="rounded-xl border bg-white p-10 text-center text-muted-foreground">No site visits yet.</p>;
  return (
    <div className="divide-y rounded-xl border bg-white">
      {visits.map((v) => (
        <div key={v.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="font-medium">{formatDateTime(v.scheduled_at)} <StatusBadge status={v.status} className="ml-2" /></div>
            <div className="text-sm text-muted-foreground">
              {v.leads ? <Link href={`/app/leads?lead=${v.leads.id}`} className="hover:underline">{v.leads.name || "Unnamed"} · {formatPhone(v.leads.phone)}</Link> : "—"}
              {" · "}{v.projects?.name}
            </div>
            {v.raw_text && <div className="text-xs text-muted-foreground">Said on call: &ldquo;{v.raw_text}&rdquo;</div>}
          </div>
          {editable && (
            <div className="flex flex-wrap gap-2">
              <form action={setVisitStatus.bind(null, v.id)} className="flex gap-1">
                <NativeSelect name="status" defaultValue={v.status} className="w-auto">
                  {VISIT_STATUSES.map((st) => <option key={st} value={st}>{st.replace("_", " ")}</option>)}
                </NativeSelect>
                <Button size="sm" variant="outline" type="submit">Update</Button>
              </form>
              <form action={rescheduleVisit.bind(null, v.id)} className="flex gap-1">
                <Input type="datetime-local" name="scheduled_at" className="w-auto" defaultValue={v.scheduled_at ? formatInTimeZone(new Date(v.scheduled_at), TZ, "yyyy-MM-dd'T'HH:mm") : ""} />
                <Button size="sm" variant="outline" type="submit">Reschedule</Button>
              </form>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Calendar({ visits, month }: { visits: Row[]; month: string }) {
  const first = `${month}-01`;
  const firstDow = new Date(`${first}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  const daysInMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const prev = addDays(first, -1).slice(0, 7);
  const next = addDays(`${month}-${daysInMonth}`, 1).slice(0, 7);
  const today = formatInTimeZone(new Date(), TZ, "yyyy-MM-dd");
  const byDay = new Map<string, Row[]>();
  visits.forEach((v) => {
    const d = formatInTimeZone(new Date(v.scheduled_at!), TZ, "yyyy-MM-dd");
    byDay.set(d, [...(byDay.get(d) ?? []), v]);
  });
  const cells: (string | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);

  return (
    <div className="rounded-xl border bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <Link href={`/app/visits?view=calendar&month=${prev}`} className={buttonVariants({ variant: "outline", size: "sm" })}>←</Link>
        <h2 className="font-medium">{formatInTimeZone(new Date(`${first}T12:00:00Z`), TZ, "MMMM yyyy")}</h2>
        <Link href={`/app/visits?view=calendar&month=${next}`} className={buttonVariants({ variant: "outline", size: "sm" })}>→</Link>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border bg-slate-200 text-xs">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="bg-slate-50 p-2 text-center font-medium">{d}</div>)}
        {cells.map((d, i) => (
          <div key={i} className={cn("min-h-24 bg-white p-1.5", !d && "bg-slate-50", d === today && "ring-2 ring-inset ring-primary")}>
            {d && <div className="mb-1 text-muted-foreground">{Number(d.slice(8))}</div>}
            {d && byDay.get(d)?.map((v) => (
              <Link key={v.id} href={`/app/leads?lead=${v.lead_id}`} className="mb-1 block truncate rounded bg-blue-50 px-1 py-0.5 text-blue-800 hover:bg-blue-100" title={`${v.leads?.name ?? ""} · ${v.projects?.name ?? ""} · ${v.status}`}>
                {formatInTimeZone(new Date(v.scheduled_at!), TZ, "h:mma").toLowerCase()} {v.leads?.name || "Buyer"}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
