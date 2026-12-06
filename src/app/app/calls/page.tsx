import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime, formatDuration, formatNumber } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import type { Call } from "@/lib/types";

export const metadata = { title: "Calls" };
const PAGE = 25;
const OUTCOMES = ["visit_booked", "callback_requested", "send_details_only", "connected", "not_interested", "do_not_call", "wrong_number", "no_conversation"];

export default async function CallsPage({ searchParams }: PageProps<"/app/calls">) {
  const s = await requireSession();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : "");
  const outcome = str("outcome"), project = str("project"), from = str("from"), to = str("to");
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();

  let q = supabase.from("calls").select("*, leads(id, name, phone), projects(name)", { count: "exact" }).eq("org_id", s.org.id).order("created_at", { ascending: false });
  if (outcome === "failed") q = q.eq("status", "failed");
  else if (outcome) q = q.eq("outcome", outcome);
  if (project) q = q.eq("project_id", project);
  if (from) q = q.gte("created_at", `${from}T00:00:00+05:30`);
  if (to) q = q.lte("created_at", `${to}T23:59:59+05:30`);
  const [{ data, count }, { data: projects }] = await Promise.all([
    q.range((page - 1) * PAGE, page * PAGE - 1),
    supabase.from("projects").select("id, name").eq("org_id", s.org.id).order("name"),
  ]);
  const calls = (data ?? []) as (Call & { leads: { id: string; name: string | null; phone: string } | null; projects: { name: string } | null })[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const link = (p: number) => `/app/calls?${new URLSearchParams({ outcome, project, from, to, page: String(p) })}`;

  return (
    <>
      <PageHeader title="Calls" description={`${formatNumber(count ?? 0)} calls`} />
      <form className="mb-4 flex flex-wrap gap-2" action="/app/calls">
        <NativeSelect name="outcome" defaultValue={outcome} className="w-auto">
          <option value="">All outcomes</option>
          {OUTCOMES.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
          <option value="failed">failed to connect</option>
        </NativeSelect>
        <NativeSelect name="project" defaultValue={project} className="w-auto">
          <option value="">All projects</option>
          {(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
        <Input type="date" name="from" defaultValue={from} className="w-auto" aria-label="From" />
        <Input type="date" name="to" defaultValue={to} className="w-auto" aria-label="To" />
        <Button variant="secondary" type="submit">Filter</Button>
      </form>
      <div className="rounded-xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead><TableHead>Lead</TableHead><TableHead className="hidden md:table-cell">Project</TableHead>
              <TableHead>Duration</TableHead><TableHead>Outcome</TableHead><TableHead className="hidden lg:table-cell">Recording</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {calls.length === 0 && <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No calls yet.</TableCell></TableRow>}
            {calls.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(c.started_at ?? c.created_at)}</TableCell>
                <TableCell>
                  {c.leads ? <Link href={`/app/leads?lead=${c.leads.id}`} className="font-medium hover:underline">{c.leads.name || formatPhone(c.leads.phone)}</Link> : "—"}
                </TableCell>
                <TableCell className="hidden md:table-cell">{c.projects?.name ?? "—"}</TableCell>
                <TableCell>{formatDuration(c.duration_secs)}</TableCell>
                <TableCell><StatusBadge status={c.outcome ?? c.status} /></TableCell>
                <TableCell className="hidden lg:table-cell">
                  {c.status === "done" ? <audio controls preload="none" className="h-8 w-56" src={`/api/recordings/${c.id}`} /> : <span className="text-xs text-muted-foreground">{c.error ?? "—"}</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>Page {page} of {pages}</span>
        <div className="flex gap-2">
          {page > 1 && <Link href={link(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Previous</Link>}
          {page < pages && <Link href={link(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Next</Link>}
        </div>
      </div>
    </>
  );
}
