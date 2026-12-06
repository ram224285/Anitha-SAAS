// Calling engine: picks callable leads (atomically, via a SQL function with row locks)
// and starts an ElevenLabs outbound call for each one.
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { MAX_ATTEMPTS, retryAt } from "@/lib/time";
import { startOutboundCall } from "@/lib/calling/elevenlabs";
import type { Lead, Project } from "@/lib/types";

export type DispatchResult = {
  leadId: string;
  ok: boolean;
  conversationId?: string | null;
  error?: string;
};

type Options = { leadId?: string; force?: boolean; limit?: number };

/**
 * Compliance is enforced inside claim_leads_for_dispatch (consent, suppression list,
 * max 3 attempts, calling window in IST, project and org active). Claimed leads are
 * already marked 'calling' with attempts + 1, so they cannot be picked twice.
 */
export async function dispatch(opts: Options = {}): Promise<DispatchResult[]> {
  const db = createAdminClient();

  if (!opts.leadId) {
    const { error } = await db.rpc("recover_stale_calls");
    if (error) console.error("recover_stale_calls failed", error.message);
  }

  const { data: leads, error } = await db.rpc("claim_leads_for_dispatch", {
    p_limit: opts.limit ?? 20,
    p_lead_id: opts.leadId ?? null,
    p_force: opts.force ?? false,
  });
  if (error) throw new Error(`claim_leads_for_dispatch failed: ${error.message}`);
  const claimed = (leads ?? []) as Lead[];
  if (!claimed.length) return [];

  const projectIds = [...new Set(claimed.map((l) => l.project_id).filter(Boolean))] as string[];
  const { data: projects } = await db.from("projects").select("*").in("id", projectIds);
  const byId = new Map((projects as Project[] | null ?? []).map((p) => [p.id, p]));

  const results: DispatchResult[] = [];
  // Small batches: ElevenLabs responds in about a second per call.
  for (let i = 0; i < claimed.length; i += 5) {
    const batch = claimed.slice(i, i + 5);
    results.push(...(await Promise.all(batch.map((lead) => callLead(lead, byId.get(lead.project_id!)!)))));
  }
  return results;
}

async function callLead(lead: Lead, project: Project): Promise<DispatchResult> {
  const db = createAdminClient();
  const agentId = project.elevenlabs_agent_id || env.defaultAgentId();
  const phoneNumberId = project.elevenlabs_phone_number_id || env.defaultPhoneNumberId();
  const provider = project.elevenlabs_phone_number_id ? project.telephony_provider : env.defaultTelephonyProvider();

  const { data: call } = await db
    .from("calls")
    .insert({ org_id: lead.org_id, lead_id: lead.id, project_id: project.id, status: "initiated", started_at: new Date().toISOString() })
    .select("id")
    .single();

  // Configuration problem: do not burn an attempt, put the lead back in the queue for later.
  if (!agentId || !phoneNumberId) {
    const msg = !agentId
      ? "No ElevenLabs agent id set on the project or ELEVENLABS_DEFAULT_AGENT_ID."
      : "No phone number connected yet (set ELEVENLABS_PHONE_NUMBER_ID or the project's phone number id).";
    await db.from("calls").update({ status: "failed", error: msg }).eq("id", call?.id);
    await db
      .from("leads")
      .update({ status: "queued", attempts: Math.max(0, lead.attempts - 1), next_attempt_at: retryAt(project).toISOString() })
      .eq("id", lead.id);
    return { leadId: lead.id, ok: false, error: msg };
  }

  try {
    const res = await startOutboundCall({
      provider,
      agentId,
      agentPhoneNumberId: phoneNumberId,
      toNumber: lead.phone,
      dynamicVariables: {
        lead_name: lead.name || "there",
        project_name: project.name,
        rm_name: project.rm_name || "our relationship manager",
        lead_id: lead.id,
        org_id: lead.org_id,
        call_id: call?.id ?? "",
      },
    });
    if (!res.ok) throw new Error(res.message || "ElevenLabs did not start the call");
    await db.from("calls").update({ elevenlabs_conversation_id: res.conversationId }).eq("id", call?.id);
    return { leadId: lead.id, ok: true, conversationId: res.conversationId };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.from("calls").update({ status: "failed", error: msg.slice(0, 1000) }).eq("id", call?.id);
    await markAttemptFailed(lead, project);
    return { leadId: lead.id, ok: false, error: msg };
  }
}

/** After a failed / unanswered attempt: retry in 2 hours (inside the window) or give up after 3. */
export async function markAttemptFailed(lead: Pick<Lead, "id" | "attempts">, project: Project) {
  const db = createAdminClient();
  const exhausted = lead.attempts >= MAX_ATTEMPTS;
  await db
    .from("leads")
    .update({
      status: exhausted ? "failed" : "queued",
      next_attempt_at: exhausted ? null : retryAt(project).toISOString(),
    })
    .eq("id", lead.id);
}
