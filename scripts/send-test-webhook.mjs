#!/usr/bin/env node
// Sends a fake, correctly signed ElevenLabs post-call webhook to your app, so you can test
// call results without a real call.
//
// Usage:
//   node scripts/send-test-webhook.mjs --lead <lead_id> [--outcome visit_booked] [--url http://localhost:3000]
//   Outcomes: visit_booked | callback_requested | send_details_only | not_interested | do_not_call | wrong_number | no_conversation | failure
//   Reads ELEVENLABS_WEBHOOK_SECRET from .env.local (or the environment).
import { createHmac, randomUUID } from "crypto";
import { readFileSync, existsSync } from "fs";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
const url = (args.url ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000") + "/api/webhooks/elevenlabs";
const leadId = args.lead;
const outcome = args.outcome ?? "visit_booked";
if (!secret) throw new Error("Set ELEVENLABS_WEBHOOK_SECRET");
if (!leadId) throw new Error("Pass --lead <lead_id> (copy it from the lead URL: /app/leads?lead=...)");

const conversationId = args.conversation ?? `conv_test_${randomUUID().slice(0, 8)}`;
const now = Math.floor(Date.now() / 1000);
const dv = { lead_id: leadId, ...(args.call ? { call_id: args.call } : {}) };

const fields = {
  lead_name: "Rahul Sharma",
  call_outcome: outcome,
  purpose: "self use",
  configuration: "2 BHK",
  budget: "80 lakh to 1 crore",
  timeline: "within 3 months",
  needs_home_loan: "yes",
  visit_datetime: outcome === "visit_booked" ? "Saturday 11 am" : null,
  callback_time: outcome === "callback_requested" ? "tomorrow evening" : null,
  objections: "wants to compare with another project in Baner",
  lead_score: outcome === "visit_booked" ? "5" : "3",
};

const payload =
  outcome === "failure"
    ? { type: "call_initiation_failure", event_timestamp: now, data: { agent_id: "agent_test", conversation_id: conversationId, failure_reason: "no-answer", conversation_initiation_client_data: { dynamic_variables: dv } } }
    : {
        type: "post_call_transcription",
        event_timestamp: now,
        data: {
          agent_id: "agent_test",
          conversation_id: conversationId,
          status: "done",
          transcript:
            outcome === "no_conversation"
              ? [{ role: "agent", message: "Hi... this is Anika, from Skyline Residences in Baner.", time_in_call_secs: 0 }]
              : [
                  { role: "agent", message: "Hi... this is Anika, from Skyline Residences in Baner. May I know who I'm speaking with?", time_in_call_secs: 0 },
                  { role: "user", message: "Hi, this is Rahul.", time_in_call_secs: 4 },
                  { role: "agent", message: "Thanks Rahul! Are you looking for a home for yourself or as an investment?", time_in_call_secs: 6 },
                  { role: "user", message: "For myself. A 2 BHK, budget around 80 lakh to 1 crore.", time_in_call_secs: 11 },
                  { role: "agent", message: "Lovely. Would you like to visit the site this weekend? Saturday 11 am works?", time_in_call_secs: 18 },
                  { role: "user", message: "Yes, Saturday 11 am is fine.", time_in_call_secs: 24 },
                ],
          metadata: { start_time_unix_secs: now - 180, call_duration_secs: 174 },
          analysis: {
            call_successful: "success",
            transcript_summary: `Rahul wants a 2 BHK for self use, budget 80 L-1 Cr, buying within 3 months. Outcome: ${outcome}.`,
            evaluation_criteria_results: {
              site_visit_booked: { criteria_id: "site_visit_booked", result: outcome === "visit_booked" ? "success" : "failure", rationale: "test" },
              no_made_up_facts: { criteria_id: "no_made_up_facts", result: "success", rationale: "test" },
            },
            data_collection_results: Object.fromEntries(
              Object.entries(fields).map(([k, v]) => [k, { data_collection_id: k, value: v, rationale: "test" }]),
            ),
          },
          conversation_initiation_client_data: { dynamic_variables: dv },
        },
      };

const body = JSON.stringify(payload);
const t = Math.floor(Date.now() / 1000);
const sig = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
const res = await fetch(url, {
  method: "POST",
  headers: { "content-type": "application/json", "elevenlabs-signature": `t=${t},v0=${sig}` },
  body,
});
console.log(res.status, await res.text());
console.log(`conversation_id: ${conversationId}  (send again with --conversation ${conversationId} to test idempotency)`);
