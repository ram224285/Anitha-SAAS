import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { defaultRange, loadOverview } from "@/lib/reports/overview";
import { PageHeader } from "@/components/page-header";
import { OverviewView } from "@/components/overview/overview-view";

export const metadata = { title: "Overview" };

export default async function OverviewPage({ searchParams }: PageProps<"/app">) {
  const s = await requireSession();
  const sp = await searchParams;
  const def = defaultRange();
  const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const filters = {
    project: typeof sp.project === "string" && sp.project ? sp.project : undefined,
    from: isDate(sp.from) ? sp.from : def.from,
    to: isDate(sp.to) ? sp.to : def.to,
  };
  const supabase = await createClient();
  const [data, { data: projects }] = await Promise.all([
    loadOverview(supabase, s.org.id, filters),
    supabase.from("projects").select("id, name").eq("org_id", s.org.id).order("name"),
  ]);
  return (
    <>
      <PageHeader title="Overview" description={s.org.name} />
      <OverviewView data={data} filters={filters} projects={projects ?? []} basePath="/app" leadLinkBase="/app/leads?lead=" />
    </>
  );
}
