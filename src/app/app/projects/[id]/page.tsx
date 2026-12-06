import { notFound } from "next/navigation";
import { requireSession, canWrite } from "@/lib/auth";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TalkToAgent } from "@/components/talk-to-agent";
import { ProjectForm } from "../project-form";
import { updateProject } from "../actions";
import type { Project } from "@/lib/types";

export default async function ProjectPage({ params, searchParams }: PageProps<"/app/projects/[id]">) {
  const s = await requireSession();
  const { id } = await params;
  const { created } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("id", id).maybeSingle<Project>();
  if (!data) notFound();

  return (
    <>
      <PageHeader title={data.name} description={[data.locality, data.city].filter(Boolean).join(", ")} />
      {created && <p className="mb-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Project created. Next: add leads, or create an intake key in Settings.</p>}
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card><CardContent>
          <ProjectForm project={data} action={updateProject.bind(null, data.id)} defaultAgentId={env.defaultAgentId()} readOnly={!canWrite(s.profile.role)} />
        </CardContent></Card>
        <Card className="h-fit">
          <CardHeader><CardTitle>Talk to the agent</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Test this project&apos;s agent in your browser (uses your microphone). No phone number needed.</p>
            <TalkToAgent
              agentId={data.elevenlabs_agent_id || env.defaultAgentId()}
              dynamicVariables={{ lead_name: s.profile.full_name || "there", project_name: data.name, rm_name: data.rm_name || "our relationship manager" }}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
