// POST /api/agent-token {agentId?} - short-lived signed WebSocket URL to talk to an agent in the browser.
// Anonymous visitors (landing page demo) can only use the default agent and are rate limited.
// Logged-in users can use the default agent or any agent set on one of their org's projects.
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getConversationSignedUrl } from "@/lib/calling/elevenlabs";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { agentId?: string };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const defaultAgent = env.defaultAgentId();
  let agentId = body.agentId || defaultAgent;

  if (!user) {
    agentId = defaultAgent;
    if (!(await rateLimit(`agent-token:${await clientIp()}`, 5, 3600))) {
      return NextResponse.json({ error: "Demo limit reached. Please book a demo instead." }, { status: 429 });
    }
  } else if (agentId !== defaultAgent) {
    const { data } = await supabase.from("projects").select("id").eq("elevenlabs_agent_id", agentId).limit(1);
    if (!data?.length) return NextResponse.json({ error: "Unknown agent" }, { status: 403 });
  }
  if (!agentId) return NextResponse.json({ error: "No agent configured" }, { status: 503 });

  try {
    return NextResponse.json({ signedUrl: await getConversationSignedUrl(agentId) });
  } catch (e) {
    console.error("agent token failed", e);
    return NextResponse.json({ error: "Could not start the conversation" }, { status: 502 });
  }
}
