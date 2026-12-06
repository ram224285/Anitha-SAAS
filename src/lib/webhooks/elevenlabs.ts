// ElevenLabs post-call webhooks: signature check + processing.
// Event types handled (see https://elevenlabs.io/docs -> Agents Platform -> Post-call webhooks):
//   post_call_transcription  - transcript, analysis, data collection results
//   call_initiation_failure  - the phone call never connected (busy, no answer, ...)
//   post_call_audio          - full call audio as base64 (optional; we also fetch audio via API)
import "server-only";
import { hmacSha256Hex, safeEqual } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchConversationAudio } from "@/lib/calling/elevenlabs";
import { markAttemptFailed } from "@/lib/calling/dispatch";
import { nextWindowOpen, parseSpokenDateTime, retryAt } from "@/lib/time";
import { notifyVisitBooked, sendBrochure } from "@/lib/whatsapp/notify";
import type { Call, CallOutcome, Lead, LeadStatus, Project } from "@/lib/types";

const TOLERANCE_SECS = 30 * 60;

/**
 * Header format: "t=<unix seconds>,v0=<hex hmac>", where the HMAC-SHA256 is computed over
 * `${t}.${rawBody}` with the webhook secret. Rejects signatures older than 30 minutes.
 */
export function verifySignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowMs = Date.now(),
): { ok: true } | { ok: false; error: string } {
  if (!header) return { ok: false, error: "missing signature header" };
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  if (!parts.t || !parts.v0 || !Number.isFinite(t)) return { ok: false, error: "malformed signature header" };
  if (nowMs / 1000 - t > TOLERANCE_SECS) return { ok: false, error: "signature too old" };
  if (t - nowMs / 1000 > 300) return { ok: false, error: "signature timestamp in the future" };
  const expected = hmacSha256Hex(secret, `${parts.t}.${rawBody}`);
  if (!safeEqual(expected, parts.v0)) return { ok: false, error: "invalid signature" };
  return { ok: true };
}

// ------------------------------------------------------------------ payload types

type DataCollectionResult = { value?: unknown; rationale?: string };
type TranscriptTurn = { role: string; message: string | null; time_in_call_secs?: number };

export type ElevenLabsEvent = {
  type: string;
  event_timestamp?: number;
  data: {
    agent_id?: string;
    conversation_id?: string;
    status?: string;
    transcript?: TranscriptTurn[];
    metadata?: { start_time_unix_secs?: number; call_duration_secs?: number; [k: string]: unknown };
    analysis?: {
      evaluation_criteria_results?: Record<string, unknown>;
      data_collection_results?: Record<string, DataCollectionResult>;
      call_successful?: string;
      transcript_summary?: string;
    };
    conversation_initiation_client_data?: { dynamic_variables?: Record<string, unknown> };
    failure_reason?: string;
    full_audio?: string;
  };
};

const OUTCOMES: CallOutcome[] = [
  "visit_booked", "callback_requested", "send_details_only", "not_interested",
  "do_not_call", "wrong_number", "no_conversation",
];

function str(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s && s.toLowerCase() !== "null" && s.toLowerCase() !== "none" ? s : null;
}

export function normalizeOutcome(v: unknown): CallOutcome | null {
  const s = str(v)?.toLowerCase().replace(/[\s-]+/g, "_");
  return s && (OUTCOMES as string[]).includes(s) ? (s as CallOutcome) : null;
}

export function parseScore(v: unknown): number | null {
  const n = Math.round(Number(str(v)));
  return Number.isFinite(n) ? Math.max(0, Math.min(5, n)) : null;
}

// ------------------------------------------------------------------ processing

/** Processes one event. Safe to run twice for the same event (idempotent). Returns a short note. */
export async function processEvent(event: ElevenLabsEvent, { force = false } = {}): Promise<string> {
  switch (event.type) {
    case "post_call_transcription":
      return processTranscription(event, force);
    case "call_initiation_failure":
      return processInitiationFailure(event);
    case "post_call_audio":
      return processAudio(event);
    default:
      return `ignored event type ${event.type}`;
  }
}

async function findOrCreateCall(event: ElevenLabsEvent): Promise<Call | null> {
  const db = createAdminClient();
  const convId = event.data.conversation_id;
  const dyn = event.data.conversation_initiation_client_data?.dynamic_variables ?? {};

  if (convId) {
    const { data } = await db.from("calls").select("*").eq("elevenlabs_conversation_id", convId).maybeSingle();
    if (data) return data as Call;
  }
  const callId = str(dyn.call_id);
  if (callId) {
    const { data } = await db.from("calls").select("*").eq("id", callId).maybeSingle();
    if (data) {
      if (convId && !data.elevenlabs_conversation_id) {
        await db.from("calls").update({ elevenlabs_conversation_id: convId }).eq("id", callId);
      }
      return { ...(data as Call), elevenlabs_conversation_id: convId ?? data.elevenlabs_conversation_id };
    }
  }
  const leadId = str(dyn.lead_id);
  if (leadId) {
    const { data: lead } = await db.from("leads").select("id, org_id, project_id").eq("id", leadId).maybeSingle();
    if (lead) {
      const { data } = await db
        .from("calls")
        .upsert(
          { org_id: lead.org_id, lead_id: lead.id, project_id: lead.project_id, elevenlabs_conversation_id: convId, status: "initiated" },
          { onConflict: "elevenlabs_conversation_id" },
        )
        .select("*")
        .single();
      return data as Call;
    }
  }
  return null;
}

async function processTranscription(event: ElevenLabsEvent, force: boolean): Promise<string> {
  const db = createAdminClient();
  const call = await findOrCreateCall(event);
  if (!call) return "no matching call or lead (for example a browser test call) - stored only";

  // Idempotency: claim the call for processing; a second delivery finds processed_at already set.
  let claim = db.from("calls").update({ processed_at: new Date().toISOString() }).eq("id", call.id);
  if (!force) claim = claim.is("processed_at", null);
  const { data: claimed } = await claim.select("id");
  if (!claimed?.length) return "already processed";

  const d = event.data;
  const dc = d.analysis?.data_collection_results ?? {};
  const fields: Record<string, string | null> = {};
  for (const [k, v] of Object.entries(dc)) fields[k] = str(v?.value);

  const userSpoke = (d.transcript ?? []).some((t) => t.role === "user" && str(t.message));
  const outcome: CallOutcome | "connected" =
    normalizeOutcome(fields.call_outcome) ?? (userSpoke ? "connected" : "no_conversation");
  const score = parseScore(fields.lead_score);

  await db
    .from("calls")
    .update({
      status: "done",
      elevenlabs_conversation_id: d.conversation_id ?? call.elevenlabs_conversation_id,
      started_at: d.metadata?.start_time_unix_secs
        ? new Date(d.metadata.start_time_unix_secs * 1000).toISOString()
        : call.started_at,
      duration_secs: d.metadata?.call_duration_secs ?? null,
      outcome,
      summary: d.analysis?.transcript_summary ?? null,
      transcript: d.transcript ?? null,
      data: { ...fields, _rationale: Object.fromEntries(Object.entries(dc).map(([k, v]) => [k, v?.rationale ?? null])) },
      evaluation: d.analysis?.evaluation_criteria_results ?? null,
    })
    .eq("id", call.id);

  if (!call.lead_id) return `processed call ${call.id} (no lead)`;
  const { data: lead } = await db.from("leads").select("*").eq("id", call.lead_id).single<Lead>();
  const { data: project } = await db.from("projects").select("*").eq("id", lead?.project_id).maybeSingle<Project>();
  if (!lead || !project) return `processed call ${call.id} (lead or project missing)`;

  const update: Partial<Lead> = {};
  if (score !== null) update.lead_score = score;
  if (!lead.name && fields.lead_name) update.name = fields.lead_name;

  const statusFor: Record<string, LeadStatus> = {
    visit_booked: "visit_booked",
    callback_requested: "callback",
    send_details_only: "connected",
    not_interested: "not_interested",
    do_not_call: "do_not_call",
    wrong_number: "failed",
    connected: "connected",
  };

  let visitId: string | null = null;
  if (outcome === "no_conversation") {
    await markAttemptFailed(lead, project);
  } else {
    update.status = statusFor[outcome];
    update.next_attempt_at = null;

    if (outcome === "callback_requested") {
      const minAt = new Date(Date.now() + 15 * 60_000);
      const parsed = parseSpokenDateTime(fields.callback_time, new Date(), 18 * 60);
      const at = parsed && parsed > minAt ? nextWindowOpen(project, parsed) : retryAt(project);
      update.next_attempt_at = at.toISOString();
      update.attempts = 0; // the buyer asked for this call: start a fresh 3-attempt cycle
    }
    if (outcome === "wrong_number") update.notes = [lead.notes, "Wrong number (from call)"].filter(Boolean).join("\n");
    if (outcome === "do_not_call") {
      await db
        .from("suppression_list")
        .upsert({ org_id: lead.org_id, phone: lead.phone, reason: "Asked not to be called (on AI call)" }, { onConflict: "org_id,phone", ignoreDuplicates: true });
    }
    if (outcome === "visit_booked") {
      const when = parseSpokenDateTime(fields.visit_datetime, new Date(), 11 * 60);
      const { data: visit } = await db
        .from("site_visits")
        .upsert(
          {
            org_id: lead.org_id,
            lead_id: lead.id,
            project_id: project.id,
            call_id: call.id,
            scheduled_at: when?.toISOString() ?? null,
            raw_text: fields.visit_datetime,
          },
          { onConflict: "call_id" },
        )
        .select("id")
        .single();
      visitId = visit?.id ?? null;
    }
    await db.from("leads").update(update).eq("id", lead.id);
  }

  // Notifications are deduplicated by key inside the WhatsApp module, so retries are safe.
  try {
    if (visitId) await notifyVisitBooked(visitId, fields);
    if (outcome === "send_details_only") await sendBrochure(lead, project);
  } catch (e) {
    console.error("whatsapp notify failed", e);
  }
  return `processed call ${call.id}: ${outcome}`;
}

async function processInitiationFailure(event: ElevenLabsEvent): Promise<string> {
  const db = createAdminClient();
  const call = await findOrCreateCall(event);
  if (!call) return "no matching call";
  const { data: claimed } = await db
    .from("calls")
    .update({ status: "failed", error: `call not connected: ${event.data.failure_reason ?? "unknown"}`, processed_at: new Date().toISOString() })
    .eq("id", call.id)
    .is("processed_at", null)
    .select("id");
  if (!claimed?.length) return "already processed";
  if (!call.lead_id) return "failure recorded";
  const { data: lead } = await db.from("leads").select("*").eq("id", call.lead_id).single<Lead>();
  const { data: project } = await db.from("projects").select("*").eq("id", lead?.project_id).maybeSingle<Project>();
  if (lead && project && lead.status === "calling") await markAttemptFailed(lead, project);
  return `call ${call.id} failed to connect (${event.data.failure_reason ?? "unknown"})`;
}

async function processAudio(event: ElevenLabsEvent): Promise<string> {
  const call = await findOrCreateCall(event);
  if (!call || !event.data.full_audio) return "no call or audio";
  if (call.recording_path) return "recording already stored";
  await uploadRecording(call, Buffer.from(event.data.full_audio, "base64"));
  return "recording stored";
}

async function uploadRecording(call: Pick<Call, "id" | "org_id">, bytes: Uint8Array): Promise<string> {
  const db = createAdminClient();
  const path = `${call.org_id}/${call.id}.mp3`;
  const { error } = await db.storage.from("recordings").upload(path, bytes, { contentType: "audio/mpeg", upsert: true });
  if (error) throw new Error(`recording upload failed: ${error.message}`);
  await db.from("calls").update({ recording_path: path }).eq("id", call.id);
  return path;
}

/** Fetches the call audio from ElevenLabs and stores it in the private bucket (if not stored yet). */
export async function ensureRecording(call: Call): Promise<string | null> {
  if (call.recording_path) return call.recording_path;
  if (!call.elevenlabs_conversation_id) return null;
  const bytes = await fetchConversationAudio(call.elevenlabs_conversation_id);
  if (!bytes.length) return null;
  return uploadRecording(call, bytes);
}
