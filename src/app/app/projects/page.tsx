import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { requireSession, canWrite } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Project } from "@/lib/types";

export const metadata = { title: "Projects" };

export default async function ProjectsPage({ searchParams }: PageProps<"/app/projects">) {
  const s = await requireSession();
  const { welcome } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("org_id", s.org.id).order("created_at", { ascending: false });
  const projects = (data ?? []) as Project[];

  return (
    <>
      <PageHeader title="Projects" description="Each project has its own calling window, RM and voice agent.">
        {canWrite(s.profile.role) && (
          <Link href="/app/projects/new" className={buttonVariants()}><Plus /> New project</Link>
        )}
      </PageHeader>
      {welcome && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          Welcome! Start by creating your first project. Then add leads and Anika will call them.
        </div>
      )}
      {projects.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center gap-3 py-12 text-center text-muted-foreground">
          <Building2 className="size-8" /> No projects yet.
        </CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <Link key={p.id} href={`/app/projects/${p.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{p.name}</h3>
                    <span className={p.active ? "text-xs text-emerald-600" : "text-xs text-slate-400"}>{p.active ? "Active" : "Paused"}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{[p.locality, p.city].filter(Boolean).join(", ") || "—"}</p>
                  <p className="text-xs text-muted-foreground">
                    Calls {p.calling_start.slice(0, 5)}–{p.calling_end.slice(0, 5)} IST · RM {p.rm_name || "—"}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
