import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentMonthRange } from "@/lib/usage";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatNumber } from "@/lib/format";
import type { Organization } from "@/lib/types";
import { CreateOrgForm } from "./create-org-form";
import { setOrgStatus } from "./actions";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  const db = createAdminClient();
  const [{ data: orgs }, { data: usage }] = await Promise.all([
    db.from("organizations").select("*").order("created_at", { ascending: false }),
    db.rpc("org_usage", currentMonthRange()),
  ]);
  const byOrg = new Map((usage ?? []).map((u: { org_id: string }) => [u.org_id, u]));

  return (
    <>
      <PageHeader title="Organizations" description="Usage is for the current month (IST)." />
      <Card className="mb-6">
        <CardHeader><CardTitle>New client</CardTitle></CardHeader>
        <CardContent><CreateOrgForm /></CardContent>
      </Card>
      <div className="rounded-xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Organization</TableHead><TableHead>Plan</TableHead><TableHead className="text-right">Leads</TableHead>
              <TableHead className="text-right">Calls</TableHead><TableHead className="text-right">Minutes</TableHead>
              <TableHead className="text-right">Visits</TableHead><TableHead>Status</TableHead><TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(orgs as Organization[] | null)?.map((o) => {
              const u = byOrg.get(o.id) as { leads: number; calls: number; minutes: number; visits: number } | undefined;
              const pct = o.monthly_minutes_limit ? Number(u?.minutes ?? 0) / o.monthly_minutes_limit : 0;
              return (
                <TableRow key={o.id}>
                  <TableCell>
                    <Link href={`/admin/orgs/${o.id}`} className="font-medium hover:underline">{o.name}</Link>
                    <div className="text-xs text-muted-foreground">since {formatDate(o.created_at)}</div>
                  </TableCell>
                  <TableCell className="capitalize">{o.plan}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(u?.leads)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(u?.calls)}</TableCell>
                  <TableCell className={`text-right tabular-nums ${pct >= 0.8 ? "font-semibold text-amber-700" : ""}`}>
                    {formatNumber(Number(u?.minutes ?? 0))} / {formatNumber(o.monthly_minutes_limit)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(u?.visits)}</TableCell>
                  <TableCell><StatusBadge status={o.status} /></TableCell>
                  <TableCell>
                    <form action={setOrgStatus.bind(null, o.id, o.status === "active" ? "suspended" : "active")}>
                      <Button size="sm" variant={o.status === "active" ? "destructive" : "outline"} type="submit">
                        {o.status === "active" ? "Suspend" : "Reactivate"}
                      </Button>
                    </form>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
