import { requireRole } from "@/lib/auth";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TalkToAgent } from "@/components/talk-to-agent";
import { TestCallForm } from "./test-call-form";

export const metadata = { title: "Test call" };

export default async function TestCallPage() {
  const s = await requireRole(["owner", "manager", "super_admin"]);
  const supabase = await createClient();
  const { data: projects } = await supabase.from("projects").select("id, name").eq("org_id", s.org.id).order("name");
  const phoneReady = !!env.defaultPhoneNumberId();
  return (
    <>
      <PageHeader title="Test the agent" description="Hear exactly what your buyers hear." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Talk in your browser</CardTitle>
            <CardDescription>Works today, no phone number needed. Uses your microphone.</CardDescription>
          </CardHeader>
          <CardContent>
            <TalkToAgent agentId={env.defaultAgentId()} dynamicVariables={{ lead_name: s.profile.full_name || "there" }} size="lg" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Get a real phone call</CardTitle>
            <CardDescription>
              {phoneReady ? "Anika calls your number through your connected phone line." : "Available once your Exotel/SIP number is connected in ElevenLabs and ELEVENLABS_PHONE_NUMBER_ID is set."}
            </CardDescription>
          </CardHeader>
          <CardContent>{projects?.length ? <TestCallForm projects={projects} /> : <p className="text-sm text-muted-foreground">Create a project first.</p>}</CardContent>
        </Card>
      </div>
    </>
  );
}
