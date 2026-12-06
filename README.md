# LeadDial — AI pre-sales caller for Indian real estate

Every property lead called in 60 seconds. Leads come in (website form, intake API, CSV, manual) →
the app calls each lead through the ElevenLabs agent **Anika** → Anika qualifies the buyer and books a
site visit → ElevenLabs posts the results to our webhook → we store them, confirm the visit on WhatsApp,
and show everything on the builder's dashboard.

Stack: Next.js 16 · Supabase (Postgres, Auth, RLS, Storage, pg_cron) · ElevenLabs Agents · WhatsApp Cloud API · Vercel.

---

## Architecture

```
 Website form / Zapier / portals ──POST /api/intake/{projectId}──┐
 CSV upload, manual add (dashboard) ─────────────────────────────┤
                                                                  ▼
                                                   leads (status=queued, next_attempt_at)
                                                                  │
 pg_cron every minute ──POST /api/cron/dispatch──► claim_leads_for_dispatch()  ← SQL, row locks,
 (and immediately after a lead is created)              │          consent / DNC / window / 3 attempts
                                                        ▼
                                   ElevenLabs outbound call (SIP trunk / Exotel / Twilio)
                                                        │
 ElevenLabs ──POST /api/webhooks/elevenlabs (HMAC)──► webhook_events (raw) → process (idempotent)
                                                        │
                    calls · leads.status · site_visits · suppression_list · recording → Storage
                                                        │
                           WhatsApp: buyer confirmation, RM alert, brochure, reminders, daily summary
```

| Folder | What |
|---|---|
| `supabase/migrations/` | Schema, RLS policies, SQL functions (signup, dispatch locking, rate limits, usage) |
| `supabase/cron.sql` | pg_cron jobs, run once by hand (contains your URL + secret) |
| `src/proxy.ts` | Session refresh + protects `/app` and `/admin` (Next 16's renamed middleware) |
| `src/lib/calling/` | ElevenLabs SDK wrapper and the dispatcher |
| `src/lib/webhooks/elevenlabs.ts` | Signature verification and post-call processing |
| `src/lib/whatsapp/` | Template definitions, sender, notification rules |
| `src/lib/time.ts` | IST calling windows, retry timing, "Saturday 11 am" parsing |
| `src/app/app/*` | Builder dashboard · `src/app/admin/*` super-admin · `src/app/page.tsx` landing |
| `scripts/send-test-webhook.mjs` | Fake signed webhook for testing without a real call |

---

## Setup (first time, about 30 minutes)

### 1. Supabase
1. Create a project at supabase.com (name `voice-agent`, region Mumbai `ap-south-1`).
2. **Project Settings → API**: copy *Project URL*, *anon public* key and *service_role* key.
3. Copy `.env.example` to `.env.local` and fill them in (the `.env.local` in this repo points at a local
   Supabase for development; replace those three values for your cloud project).
4. Link and push the migrations:
   ```bash
   npx supabase login
   ```
   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```
   ```bash
   npx supabase db push
   ```
5. **Authentication → URL Configuration**: Site URL = your app URL; add
   `http://localhost:3000/auth/callback` and `https://YOUR-APP/auth/callback` to Redirect URLs.

### 2. Run locally
```bash
npm install
```
```bash
npm run dev
```
Open http://localhost:3000, click **Book a demo → Log in → Create account**, and sign up. Signing up creates your
organization and makes you its owner.

### 3. Make yourself super admin (for `/admin`)
Supabase → SQL Editor:
```sql
update profiles set role = 'super_admin' where email = 'you@yourdomain.com';
```

### Optional: fully local Supabase (needs Docker)
```bash
npx supabase start
```
The printed `API_URL`, `ANON_KEY` and `SERVICE_ROLE_KEY` go into `.env.local`. Emails (invites, magic links)
are caught at http://127.0.0.1:54324.

---

## Features and how to test them

### Auth (`/login`, `/signup`, `/forgot-password`)
Email + password or magic link. Sign-up creates an org + owner profile (DB trigger `handle_new_user`).
Invited users join the inviting org instead. `/app/*` and `/admin/*` require login.

### Projects (`/app/projects`)
Name, locality, RM name/phone (gets WhatsApp alerts), Google Maps link, brochure link, calling window
(validated inside 09:00–21:00 IST), visit slots, ElevenLabs agent id (defaults to Anika), phone number id
and telephony provider. Each project page has **Talk to agent in browser**.

### Leads (`/app/leads`)
Search, filter (status, project, source, date), pagination, CSV export, and a detail drawer with the call
timeline, summary, collected fields, transcript, recording player, **Call now**, status and notes.
**Add lead** validates Indian mobiles (stored as `+91XXXXXXXXXX`) and de-duplicates by phone per org.
Leads without consent are saved with status `new` and never called.

### CSV import (`/app/leads/import`)
Upload → map columns → preview with validation → confirm consent → import summary
(imported, duplicates, invalid, on DNC list). Sample: `/sample-leads.csv`. Max 5,000 rows per upload.

### Intake API (`POST /api/intake/{projectId}`)
Create a key in **Settings → Intake API** (only its SHA-256 hash is stored; the key is shown once along with
a copyable curl command and an HTML form snippet). Accepts JSON with header `x-intake-key`, or a plain HTML
form post with a hidden `intake_key` field (+ optional `redirect`). Rate limited: 30/min per IP.
```bash
curl -X POST https://YOUR-APP/api/intake/PROJECT_ID -H "content-type: application/json" -H "x-intake-key: ik_..." -d '{"name":"Rahul","phone":"9876543210","source":"website","consent":true}'
```

### Do-not-call list (Settings → Do-not-call list)
Numbers here are never called; matching leads become `do_not_call`. Buyers who say "don't call me" on a call
are added automatically.

### Calling engine
- `claim_leads_for_dispatch()` (SQL) atomically picks leads that are `queued`/`callback`, due, have consent,
  are not suppressed, have < 3 attempts, and are inside the project's window **clamped to 09:00–21:00 IST**.
  `FOR UPDATE SKIP LOCKED` means a lead is never called twice at once.
- New leads are called immediately if inside the window; otherwise `next_attempt_at` = next window opening.
- A failed / unanswered attempt retries ≥ 2 hours later (inside the window); after 3 attempts → `failed`.
  When a buyer *asks* for a callback, a fresh 3-attempt cycle starts.
- Leads stuck in `calling` for 30 minutes (no webhook) go back to the queue.
- Missing phone-number configuration does not burn an attempt.
- `POST /api/cron/dispatch` with header `x-cron-secret` runs it; pg_cron calls it every minute.

### Post-call webhook (`POST /api/webhooks/elevenlabs`)
Verifies the `ElevenLabs-Signature` HMAC (rejects > 30 min old), stores the raw event in `webhook_events`,
then processes `post_call_transcription`, `call_initiation_failure` and `post_call_audio`:
outcome → lead status, lead score, visit (`"Saturday 11 am"` → next Saturday 11:00 IST, raw text kept),
callback time, DNC, retries. Processing is idempotent (same event twice = no duplicates). The recording is
copied to the private `recordings` bucket and played through 5-minute signed URLs.

Test without a real call (dev server running; copy a lead id from `/app/leads?lead=...`):
```bash
node scripts/send-test-webhook.mjs --lead LEAD_ID --outcome visit_booked
```
Outcomes: `visit_booked`, `callback_requested`, `send_details_only`, `not_interested`, `do_not_call`,
`wrong_number`, `no_conversation`, `failure`.

### Site visits (`/app/visits`)
List (filter by status, change status, reschedule) and month calendar. CSV export.

### Overview (`/app`)
KPIs (leads, calls, connect rate, visits, show-up rate, average time to first call, minutes), leads & visits
per day, outcomes, lead-score distribution, hot leads (score 4–5, not yet visited). Filter by project and dates.

### WhatsApp
Visit confirmation to the buyer + alert to the RM, brochure for `send_details_only`, reminders the day before
and 2 hours before (`/api/cron/reminders`, every 15 min), daily 8 pm summary to the owner
(`/api/cron/daily-summary`). Every message is logged in `whatsapp_messages` (status `skipped` until WhatsApp
is configured). Template texts to submit to Meta: [`docs/whatsapp-templates.md`](docs/whatsapp-templates.md).

### Team (`/app/team`)
Owners invite managers (edit) and viewers (read-only); roles are enforced in the UI and by RLS.

### Usage (Settings → Usage)
Minutes this month vs the plan limit, warning at 80%.

### Super admin (`/admin`)
List orgs with this month's leads/calls/minutes/visits, create an org and invite its owner, change plan and
minute limit, suspend/reactivate (suspended orgs are not called and see a "paused" page), view any org's
dashboard read-only, and **Webhook events** with a Retry button for failed events.

### Landing page (`/`)
Hero, how it works, benefits, pricing, FAQ, **Talk to Anika** live demo in the browser, and **Book a demo**,
which creates a lead in your own org (`DEMO_ORG_ID` + `DEMO_PROJECT_ID`) so Anika calls the prospect.
Brand name: `NEXT_PUBLIC_BRAND_NAME`. Privacy policy and terms at `/privacy` and `/terms` (templates: have
them reviewed by a lawyer).

---

## Scheduler (pg_cron)
After deploying, run [`supabase/cron.sql`](supabase/cron.sql) once in the Supabase SQL Editor with your app URL
and `CRON_SECRET`. It schedules dispatch (every minute), reminders (every 15 minutes) and the daily summary
(20:00 IST).

## Deploy to Vercel
1. Push this repo to GitHub, then Vercel → **Add New → Project** → import it.
2. Add every variable from `.env.example` (Production + Preview). Set `NEXT_PUBLIC_APP_URL` to the Vercel URL
   (later your domain).
3. Deploy. Then: Supabase Auth redirect URLs (above), `supabase/cron.sql`, and the ElevenLabs webhook below.
4. Custom domain: Vercel → Project → Settings → Domains → add it and set the DNS records shown; then update
   `NEXT_PUBLIC_APP_URL`, the Supabase Site URL, and the `app_url` secret used by cron.

## ElevenLabs setup
- **Post-call webhook**: ElevenLabs → Agents → Settings → Post-call webhook →
  `https://YOUR-APP/api/webhooks/elevenlabs`. Enable transcription (and optionally audio) events. Copy the
  secret into `ELEVENLABS_WEBHOOK_SECRET`.
- **Phone number** (once Exotel KYC is done): Agents → Phone Numbers → Import (SIP trunk / Exotel), assign it to
  Anika, put its id in `ELEVENLABS_PHONE_NUMBER_ID`, and set `ELEVENLABS_TELEPHONY_PROVIDER`.
- **Dynamic variables** sent with every call: `lead_name`, `project_name`, `rm_name`, `lead_id`, `org_id`,
  `call_id`. Use `{{lead_name}}` etc. in the agent's prompt/first message to personalise calls.
- **Data collection fields** expected from the agent: `lead_name, call_outcome, purpose, configuration, budget,
  timeline, needs_home_loan, visit_datetime, callback_time, objections, lead_score`
  (`call_outcome` ∈ visit_booked | callback_requested | send_details_only | not_interested | do_not_call |
  wrong_number | no_conversation).

## Adding a new builder client
1. `/admin` → **New client**: company, owner email, plan → they get an invite email.
2. They (or you, viewing as super admin) create a project with RM details and calling window.
3. Optional: a dedicated agent per project (duplicate Anika in ElevenLabs, set its id on the project).
4. Give them an intake key / website form snippet, or import their CSV.

## Changing the agent
Edit Anika in ElevenLabs (prompt, voice, knowledge base). Keep the data collection field names above
unchanged, or update `src/lib/webhooks/elevenlabs.ts` and `src/components/call-details.tsx` to match.

## Security notes
- RLS on every table; viewers are read-only; `webhook_events`, `rate_limits` are service-role only.
- Service-role and ElevenLabs keys are only imported from `server-only` modules.
- Webhooks: HMAC + 30-minute tolerance. Cron: shared secret. Intake: hashed keys + rate limit.
  Auth actions are rate limited per IP.
- Recordings are in a private bucket; the browser only gets 5-minute signed URLs after an RLS check.
- An intake key embedded in a public website form is visible to anyone viewing the page: it can only create
  leads for that one project and is rate limited. Revoke and rotate if abused.

## Checks
```bash
npm run typecheck && npm run lint && npm test
```
