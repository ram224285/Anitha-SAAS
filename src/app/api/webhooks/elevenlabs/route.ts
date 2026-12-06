// POST /api/webhooks/elevenlabs - ElevenLabs post-call webhook.
// 1) verify HMAC signature  2) store raw payload  3) process (idempotent)  4) always 200 once stored,
// so ElevenLabs does not retry forever; failed events can be retried from /admin/events.
import { NextResponse, after } from "next/server";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySignature, processEvent, ensureRecording, type ElevenLabsEvent } from "@/lib/webhooks/elevenlabs";
import type { Call } from "@/lib/types";

export const maxDuration = 60;

export async function POST(req: Request) {
  const raw = await req.text();
  const check = verifySignature(raw, req.headers.get("elevenlabs-signature"), env.elevenlabsWebhookSecret());
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 401 });

  let event: ElevenLabsEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const db = createAdminClient();
  // Audio payloads are large; keep the log row small.
  const stored = event.type === "post_call_audio" ? { ...event, data: { ...event.data, full_audio: "[omitted]" } } : event;
  const { data: row, error } = await db
    .from("webhook_events")
    .insert({ source: "elevenlabs", event_type: event.type, conversation_id: event.data?.conversation_id ?? null, payload: stored })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "Could not store event" }, { status: 500 });

  try {
    const note = await processEvent(event);
    await db.from("webhook_events").update({ processed: true, error: null }).eq("id", row.id);

    if (event.type === "post_call_transcription" && event.data.conversation_id) {
      const convId = event.data.conversation_id;
      after(async () => {
        const { data: call } = await db.from("calls").select("*").eq("elevenlabs_conversation_id", convId).maybeSingle<Call>();
        if (call) await ensureRecording(call).catch((e) => console.error("recording fetch failed", e));
      });
    }
    return NextResponse.json({ ok: true, note });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("webhook processing failed", msg);
    await db.from("webhook_events").update({ processed: false, error: msg.slice(0, 2000) }).eq("id", row.id);
    return NextResponse.json({ ok: true, stored: true, error: "processing failed; retry from admin" });
  }
}
