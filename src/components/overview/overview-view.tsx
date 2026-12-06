// Overview dashboard body. Used by /app (own org) and /admin/orgs/[id] (read-only view of any org).
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { ScoreBadge, StatusBadge } from "@/components/status-badge";
import { formatNumber, percent } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import type { Overview, OverviewFilters } from "@/lib/reports/overview";
import { LeadsVisitsChart, OutcomesChart, ScoreChart } from "./charts";

function fmtDelay(secs: number | null) {
  if (secs == null) return "—";
  if (secs < 90) return `${Math.round(secs)} sec`;
  if (secs < 5400) return `${Math.round(secs / 60)} min`;
  return `${(secs / 3600).toFixed(1)} h`;
}

export function OverviewView({
  data, filters, projects, basePath, leadLinkBase,
}: {
  data: Overview;
  filters: OverviewFilters;
  projects: { id: string; name: string }[];
  basePath: string;
  leadLinkBase?: string;
}) {
  const k = data.kpis;
  const tiles = [
    { label: "Leads received", value: formatNumber(k.leads) },
    { label: "Calls made", value: formatNumber(k.calls) },
    { label: "Connect rate", value: k.connectRate == null ? "—" : percent(k.connectRate * 100, 100) },
    { label: "Visits booked", value: formatNumber(k.visits) },
    { label: "Visit show-up rate", value: k.showUpRate == null ? "—" : percent(k.showUpRate * 100, 100) },
    { label: "Avg time to first call", value: fmtDelay(k.avgFirstCallSecs) },
    { label: "Minutes used", value: formatNumber(k.minutes) },
  ];

  return (
    <div className="space-y-6">
      <form action={basePath} className="flex flex-wrap items-end gap-2">
        <NativeSelect name="project" defaultValue={filters.project ?? ""} className="w-auto min-w-44">
          <option value="">All projects</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
        <Input type="date" name="from" defaultValue={filters.from} className="w-auto" aria-label="From" />
        <Input type="date" name="to" defaultValue={filters.to} className="w-auto" aria-label="To" />
        <Button type="submit" variant="secondary">Apply</Button>
      </form>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {tiles.map((t) => (
          <Card key={t.label} size="sm">
            <CardContent>
              <div className="text-xs text-muted-foreground">{t.label}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{t.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Leads and visits booked per day</CardTitle></CardHeader>
        <CardContent><LeadsVisitsChart data={data.perDay} /></CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Call outcomes</CardTitle></CardHeader>
          <CardContent><OutcomesChart data={data.outcomes} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Lead score distribution</CardTitle></CardHeader>
          <CardContent><ScoreChart data={data.scoreDist} /></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Hot leads (score 4–5, not yet visited)</CardTitle></CardHeader>
        <CardContent className="divide-y">
          {data.hot.length === 0 && <p className="text-sm text-muted-foreground">No hot leads yet.</p>}
          {data.hot.map((l) => {
            const row = (
              <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-medium">{l.name || "Unnamed"}</div>
                  <div className="text-xs text-muted-foreground">{formatPhone(l.phone)} · {l.projects?.name}</div>
                </div>
                <div className="flex items-center gap-2"><StatusBadge status={l.status} /><ScoreBadge score={l.lead_score} /></div>
              </div>
            );
            return leadLinkBase ? <Link key={l.id} href={`${leadLinkBase}${l.id}`} className="block hover:bg-slate-50">{row}</Link> : <div key={l.id}>{row}</div>;
          })}
        </CardContent>
      </Card>
    </div>
  );
}
