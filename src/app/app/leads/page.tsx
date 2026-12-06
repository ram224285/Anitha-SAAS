import Link from "next/link";
import { Download, Upload } from "lucide-react";
import { requireSession, canWrite } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { applyLeadFilters, distinctSources, readLeadFilters } from "@/lib/leads/query";
import { PageHeader } from "@/components/page-header";
import { buttonVariants, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge, ScoreBadge } from "@/components/status-badge";
import { formatDateTime, formatNumber } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { LEAD_STATUSES, type Lead } from "@/lib/types";
import { AddLeadDialog } from "./add-lead-dialog";
import { LeadDrawer } from "./lead-drawer";

export const metadata = { title: "Leads" };
const PAGE_SIZE = 25;

export default async function LeadsPage({ searchParams }: PageProps<"/app/leads">) {
  const s = await requireSession();
  const sp = await searchParams;
  const filters = readLeadFilters(sp);
  const page = Math.max(1, Number(sp.page) || 1);
  const leadId = typeof sp.lead === "string" ? sp.lead : null;
  const supabase = await createClient();

  const query = applyLeadFilters(
    supabase.from("leads").select("*, projects(name)", { count: "exact" }).eq("org_id", s.org.id).order("created_at", { ascending: false }),
    filters,
  ).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const [{ data, count }, { data: projects }, sources] = await Promise.all([
    query,
    supabase.from("projects").select("id, name").eq("org_id", s.org.id).order("name"),
    distinctSources(supabase),
  ]);
  const leads = (data ?? []) as (Lead & { projects: { name: string } | null })[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const qs = (extra: Record<string, string | number | null>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, page, ...extra })) if (v != null && v !== "") p.set(k, String(v));
    return `/app/leads?${p}`;
  };
  const exportQs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);

  return (
    <>
      <PageHeader title="Leads" description={`${formatNumber(total)} leads`}>
        <a href={`/api/export/leads?${exportQs}`} className={buttonVariants({ variant: "outline" })}><Download /> Export CSV</a>
        {canWrite(s.profile.role) && (
          <>
            <Link href="/app/leads/import" className={buttonVariants({ variant: "outline" })}><Upload /> Import CSV</Link>
            <AddLeadDialog projects={projects ?? []} />
          </>
        )}
      </PageHeader>

      <form className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-7" action="/app/leads">
        <Input name="q" defaultValue={filters.q} placeholder="Search name, phone, email" className="lg:col-span-2" />
        <NativeSelect name="status" defaultValue={filters.status ?? ""}>
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((st) => <option key={st} value={st}>{st.replace(/_/g, " ")}</option>)}
        </NativeSelect>
        <NativeSelect name="project" defaultValue={filters.project ?? ""}>
          <option value="">All projects</option>
          {(projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
        <NativeSelect name="source" defaultValue={filters.source ?? ""}>
          <option value="">All sources</option>
          {sources.map((src) => <option key={src} value={src}>{src}</option>)}
        </NativeSelect>
        <Input type="date" name="from" defaultValue={filters.from} aria-label="From date" />
        <div className="flex gap-2">
          <Input type="date" name="to" defaultValue={filters.to} aria-label="To date" />
          <Button type="submit" variant="secondary">Filter</Button>
        </div>
      </form>

      <div className="rounded-xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="hidden md:table-cell">Project</TableHead>
              <TableHead className="hidden lg:table-cell">Source</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Score</TableHead>
              <TableHead className="hidden md:table-cell">Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads.length === 0 && (
              <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No leads found.</TableCell></TableRow>
            )}
            {leads.map((l) => (
              <TableRow key={l.id} className="cursor-pointer">
                <TableCell className="font-medium">
                  <Link href={qs({ lead: l.id })} scroll={false} className="hover:underline">{l.name || "—"}</Link>
                </TableCell>
                <TableCell><Link href={qs({ lead: l.id })} scroll={false}>{formatPhone(l.phone)}</Link></TableCell>
                <TableCell className="hidden md:table-cell">{l.projects?.name ?? "—"}</TableCell>
                <TableCell className="hidden lg:table-cell">{l.source ?? "—"}</TableCell>
                <TableCell><StatusBadge status={l.status} /></TableCell>
                <TableCell><ScoreBadge score={l.lead_score} /></TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{formatDateTime(l.created_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>Page {page} of {pages}</span>
        <div className="flex gap-2">
          {page > 1 && <Link href={qs({ page: page - 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>Previous</Link>}
          {page < pages && <Link href={qs({ page: page + 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>Next</Link>}
        </div>
      </div>

      {leadId && <LeadDrawer leadId={leadId} closeHref={qs({ lead: null })} canEdit={canWrite(s.profile.role)} />}
    </>
  );
}
