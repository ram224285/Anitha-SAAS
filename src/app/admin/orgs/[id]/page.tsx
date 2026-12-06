import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { defaultRange, loadOverview } from "@/lib/reports/overview";
import { PageHeader } from "@/components/page-header";
import { OverviewView } from "@/components/overview/overview-view";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import type { Organization } from "@/lib/types";
import { updateOrgPlan } from "../../actions";

export default async function AdminOrgPage({ params, searchParams }: PageProps<"/admin/orgs/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const db = createAdminClient();
  const { data: org } = await db.from("organizations").select("*").eq("id", id).maybeSingle<Organization>();
  if (!org) notFound();

  const def = defaultRange();
  const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const filters = {
    project: typeof sp.project === "string" && sp.project ? sp.project : undefined,
    from: isDate(sp.from) ? sp.from : def.from,
    to: isDate(sp.to) ? sp.to : def.to,
  };
  const [data, { data: projects }, { data: members }] = await Promise.all([
    loadOverview(db, org.id, filters),
    db.from("projects").select("id, name").eq("org_id", org.id).order("name"),
    db.from("profiles").select("email, role").eq("org_id", org.id),
  ]);

  return (
    <>
      <PageHeader title={org.name} description={`Read-only view · ${members?.map((m) => `${m.email} (${m.role})`).join(", ") || "no members yet"}`} />
      <Card className="mb-6">
        <CardContent>
          <form action={updateOrgPlan.bind(null, org.id)} className="flex flex-wrap items-end gap-2 text-sm">
            <label className="space-y-1">Plan
              <NativeSelect name="plan" defaultValue={org.plan} className="w-36"><option value="pilot">Pilot</option><option value="growth">Growth</option><option value="scale">Scale</option></NativeSelect>
            </label>
            <label className="space-y-1">Monthly minutes limit
              <Input name="monthly_minutes_limit" type="number" defaultValue={org.monthly_minutes_limit} className="w-36" />
            </label>
            <Button type="submit" variant="outline">Save plan</Button>
          </form>
        </CardContent>
      </Card>
      <OverviewView data={data} filters={filters} projects={projects ?? []} basePath={`/admin/orgs/${org.id}`} />
    </>
  );
}
