-- Core schema for the Real Estate AI Pre-Sales Caller.
-- Every business table carries org_id; RLS is added in the next migration.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- organizations
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'pilot' check (plan in ('pilot', 'growth', 'scale')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  monthly_minutes_limit integer not null default 1000,
  owner_whatsapp text, -- E.164, receives the 8 pm daily summary
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  full_name text,
  email text,
  phone text,
  role text not null default 'viewer' check (role in ('owner', 'manager', 'viewer', 'super_admin')),
  created_at timestamptz not null default now()
);

-- Pending invitations. Written only by the server (service role).
-- The signup trigger uses this to put an invited user into the right org.
create table public.team_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner', 'manager', 'viewer')),
  invited_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index team_invites_pending_email on public.team_invites (lower(email)) where accepted_at is null;

-- ---------------------------------------------------------------- projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  city text,
  locality text,
  elevenlabs_agent_id text,
  elevenlabs_phone_number_id text,
  telephony_provider text not null default 'sip_trunk' check (telephony_provider in ('sip_trunk', 'exotel', 'twilio')),
  rm_name text,
  rm_phone text,
  maps_url text,
  brochure_url text,
  calling_start time not null default '10:00',
  calling_end time not null default '19:00',
  visit_slots jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint calling_window_order check (calling_start < calling_end)
);

-- ---------------------------------------------------------------- leads
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  name text,
  phone text not null check (phone ~ '^\+91[6-9][0-9]{9}$'),
  email text,
  source text,
  consent boolean not null default false,
  status text not null default 'new' check (status in (
    'new', 'queued', 'calling', 'connected', 'visit_booked', 'callback',
    'not_interested', 'do_not_call', 'failed'
  )),
  attempts integer not null default 0,
  next_attempt_at timestamptz,
  last_called_at timestamptz,
  first_called_at timestamptz,
  lead_score integer check (lead_score between 0 and 5),
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- calls
create table public.calls (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  lead_id uuid references public.leads (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  elevenlabs_conversation_id text,
  status text not null default 'initiated' check (status in ('initiated', 'done', 'failed')),
  started_at timestamptz,
  duration_secs integer,
  outcome text,
  summary text,
  transcript jsonb,
  data jsonb,
  evaluation jsonb,
  recording_path text,
  error text,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- site_visits
create table public.site_visits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  lead_id uuid not null references public.leads (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  call_id uuid references public.calls (id) on delete set null,
  scheduled_at timestamptz,
  raw_text text,
  status text not null default 'booked' check (status in ('booked', 'confirmed', 'done', 'no_show', 'cancelled')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- suppression_list
create table public.suppression_list (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  phone text not null,
  reason text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- intake_keys
create table public.intake_keys (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  key_hash text not null unique,
  key_prefix text not null, -- first characters, shown in the UI so keys can be told apart
  label text,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- webhook_events
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  event_type text,
  conversation_id text,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed boolean not null default false,
  error text
);

-- ---------------------------------------------------------------- whatsapp_messages
create table public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  lead_id uuid references public.leads (id) on delete set null,
  site_visit_id uuid references public.site_visits (id) on delete set null,
  to_phone text not null,
  template text not null,
  params jsonb,
  dedupe_key text unique,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  provider_message_id text,
  error text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- rate_limits
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);

-- ---------------------------------------------------------------- indexes
create index profiles_org_id on public.profiles (org_id);
create index projects_org_id on public.projects (org_id);
create index leads_org_id on public.leads (org_id);
create index leads_phone on public.leads (phone);
create unique index leads_org_phone_unique on public.leads (org_id, phone);
create index leads_dispatch on public.leads (next_attempt_at, status);
create index leads_project on public.leads (project_id);
create index calls_org_id on public.calls (org_id, created_at desc);
create unique index calls_conversation_id on public.calls (elevenlabs_conversation_id);
create index calls_lead on public.calls (lead_id);
create index site_visits_org_id on public.site_visits (org_id, scheduled_at);
create unique index site_visits_call_unique on public.site_visits (call_id);
create index suppression_org_id on public.suppression_list (org_id);
create unique index suppression_org_phone on public.suppression_list (org_id, phone);
create index intake_keys_org_id on public.intake_keys (org_id);
create index webhook_events_received on public.webhook_events (received_at desc);
create index whatsapp_messages_org_id on public.whatsapp_messages (org_id, created_at desc);
