# Project: Real Estate AI Pre-Sales Caller (SaaS)

@AGENTS.md

## What this is
A multi-tenant SaaS for Indian real-estate builders and channel partners.
Leads come in (forms, CSV, portals, ads) -> our app calls each lead within 60 seconds
through an ElevenLabs voice agent ("Anika") -> the agent qualifies the buyer and books a site visit
-> ElevenLabs sends call results to our webhook -> we store them, confirm the visit on WhatsApp,
and show everything on the builder's dashboard.

## Stack (do not add other services)
- Next.js 16 (App Router, TypeScript, Server Actions), Tailwind CSS, shadcn/ui (base-ui flavour)
  - Next 16: `middleware.ts` is now `src/proxy.ts`; `params`/`searchParams` are Promises.
- Supabase: Postgres, Auth (email + password, magic link), Row Level Security, Storage, pg_cron + pg_net
- ElevenLabs Agents API for voice calls (official SDK `@elevenlabs/elevenlabs-js`)
- Meta WhatsApp Cloud API for confirmations (direct HTTPS calls, no third-party wrapper)
- Deployed on Vercel
- Timezone for all business logic: Asia/Kolkata. Store timestamps in UTC.

## Key rules
- Multi-tenant: every business table has `org_id`. RLS must ensure users only see their org's rows.
- Never expose SUPABASE_SERVICE_ROLE_KEY or ELEVENLABS_API_KEY to the browser.
- Phone numbers stored in E.164 (+91XXXXXXXXXX). Validate Indian mobile numbers.
- Compliance: only call leads with consent = true, never call numbers on the suppression list,
  only call inside the project's calling window (default 10:00–19:00 IST, never outside 09:00–21:00),
  max 3 attempts per lead, at least 2 hours between attempts.
- Verify every webhook signature (ElevenLabs HMAC) before trusting the payload.
- Before using any ElevenLabs endpoint, check the current docs at https://elevenlabs.io/docs
  (Agents Platform -> outbound calls, batch calling, post-call webhooks). Do not guess field names.
- Keep UI simple, clean, mobile-friendly. Indian number formats (lakhs/crores) in the UI.
- Write small, readable files. Add a short README section for every feature.
- After each feature: run `npm run typecheck`, `npm run lint` and `npm test`, fix errors, and say exactly how to test it.

## Where things live
- `supabase/migrations/` schema, RLS, SQL functions (dispatch locking lives in SQL: `claim_leads_for_dispatch`)
- `src/lib/calling/` ElevenLabs client + dispatcher
- `src/lib/webhooks/elevenlabs.ts` signature check + post-call processing
- `src/lib/whatsapp/` templates, sender, notifications
- `src/lib/time.ts` IST calling windows + spoken date parsing (tested in `tests/time.test.ts`)
