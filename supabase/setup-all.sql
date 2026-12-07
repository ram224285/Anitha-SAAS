-- ONE-TIME SETUP for a new Supabase project: paste all of this into Supabase -> SQL Editor -> Run.
-- It is the three files in supabase/migrations/ combined, in order. Run it only once.
-- (Generated from the migrations; if you later use 'supabase db push', mark them applied with
--  'npx supabase migration repair --status applied 20261206000001 20261206000002 20261206000003'.)

-- ================================================== supabase/migrations/20261206000001_core_schema.sql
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

-- ================================================== supabase/migrations/20261206000002_rls.sql
-- Row Level Security.
-- Rule: users see rows of their own org. owner/manager (and super_admin in their own org) can write.
-- viewer is read-only. super_admin can read every org. Server-only tables have no policies.

create or replace function public.current_org_id()
returns uuid
language sql stable security definer set search_path = ''
as $$ select org_id from public.profiles where id = auth.uid() $$;

create or replace function public.app_role()
returns text
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select role = 'super_admin' from public.profiles where id = auth.uid()), false) $$;

create or replace function public.can_write_org(target_org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    join public.organizations o on o.id = p.org_id
    where p.id = auth.uid()
      and p.org_id = target_org
      and p.role in ('owner', 'manager', 'super_admin')
      and o.status = 'active'
  )
$$;

create or replace function public.is_org_owner(target_org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    join public.organizations o on o.id = p.org_id
    where p.id = auth.uid() and p.org_id = target_org
      and p.role in ('owner', 'super_admin') and o.status = 'active'
  )
$$;

revoke all on function public.can_write_org(uuid) from anon;
revoke all on function public.is_org_owner(uuid) from anon;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.team_invites enable row level security;
alter table public.projects enable row level security;
alter table public.leads enable row level security;
alter table public.calls enable row level security;
alter table public.site_visits enable row level security;
alter table public.suppression_list enable row level security;
alter table public.intake_keys enable row level security;
alter table public.webhook_events enable row level security;
alter table public.whatsapp_messages enable row level security;
alter table public.rate_limits enable row level security;

-- organizations / profiles / team_invites: read-only for users; changes go through server actions.
create policy org_read on public.organizations for select to authenticated
  using (id = public.current_org_id() or public.is_super_admin());

create policy profiles_read on public.profiles for select to authenticated
  using (org_id = public.current_org_id() or public.is_super_admin());

create policy invites_read on public.team_invites for select to authenticated
  using (org_id = public.current_org_id() or public.is_super_admin());

-- Standard tenant tables: read own org (or super_admin), write when owner/manager of that org.
do $$
declare t text;
begin
  foreach t in array array['projects', 'leads', 'site_visits', 'suppression_list'] loop
    execute format($f$
      create policy %1$s_read on public.%1$s for select to authenticated
        using (org_id = public.current_org_id() or public.is_super_admin());
      create policy %1$s_insert on public.%1$s for insert to authenticated
        with check (public.can_write_org(org_id));
      create policy %1$s_update on public.%1$s for update to authenticated
        using (public.can_write_org(org_id)) with check (public.can_write_org(org_id));
      create policy %1$s_delete on public.%1$s for delete to authenticated
        using (public.can_write_org(org_id));
    $f$, t);
  end loop;
end $$;

-- calls and whatsapp_messages are written only by the server; users may read them.
create policy calls_read on public.calls for select to authenticated
  using (org_id = public.current_org_id() or public.is_super_admin());

create policy whatsapp_read on public.whatsapp_messages for select to authenticated
  using (org_id = public.current_org_id() or public.is_super_admin());

-- intake_keys: only owners create/revoke.
create policy intake_keys_read on public.intake_keys for select to authenticated
  using (org_id = public.current_org_id() or public.is_super_admin());
create policy intake_keys_insert on public.intake_keys for insert to authenticated
  with check (public.is_org_owner(org_id));
create policy intake_keys_update on public.intake_keys for update to authenticated
  using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));

-- webhook_events and rate_limits: no policies -> only the service role can touch them.

-- ================================================== supabase/migrations/20261206000003_functions.sql
-- Server-side functions: signup, dispatch locking, recovery, rate limiting, usage, storage.

-- ---------------------------------------------------------------- signup
-- New auth user -> if there is a pending invite for the email, join that org with that role;
-- otherwise create a new organization and make the user its owner.
-- Note: raw_user_meta_data is user-controlled, so it is only used for display names, never for org/role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  inv public.team_invites;
  new_org uuid;
begin
  select * into inv from public.team_invites
  where lower(email) = lower(new.email) and accepted_at is null
  order by created_at desc limit 1;

  if found then
    insert into public.profiles (id, org_id, full_name, email, role)
    values (new.id, inv.org_id, new.raw_user_meta_data ->> 'full_name', new.email, inv.role);
    update public.team_invites set accepted_at = now() where id = inv.id;
  else
    insert into public.organizations (name)
    values (coalesce(nullif(trim(new.raw_user_meta_data ->> 'org_name'), ''), split_part(new.email, '@', 1) || '''s company'))
    returning id into new_org;
    insert into public.profiles (id, org_id, full_name, email, role)
    values (new.id, new_org, new.raw_user_meta_data ->> 'full_name', new.email, 'owner');
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- dispatch: claim leads
-- Atomically picks callable leads and marks them 'calling'. FOR UPDATE SKIP LOCKED means two
-- dispatchers running at once never get the same lead.
-- Compliance filters: consent, not suppressed, attempts < 3, inside the project's calling window
-- (clamped to 09:00-21:00 IST), project active, org active.
-- p_force: "Call now" for one lead ignores next_attempt_at/status (except calling / do_not_call),
-- but never the compliance filters.
create or replace function public.claim_leads_for_dispatch(
  p_limit integer default 20,
  p_lead_id uuid default null,
  p_force boolean default false,
  p_now timestamptz default now() -- injectable clock, for tests
)
returns setof public.leads
language plpgsql security definer set search_path = ''
as $$
declare
  local_now time := (p_now at time zone 'Asia/Kolkata')::time;
begin
  return query
  with picked as (
    select l.id
    from public.leads l
    join public.projects p on p.id = l.project_id
    join public.organizations o on o.id = l.org_id
    where l.consent
      and l.attempts < 3
      and p.active
      and o.status = 'active'
      and local_now >= greatest(p.calling_start, time '09:00')
      and local_now < least(p.calling_end, time '21:00')
      and not exists (
        select 1 from public.suppression_list s where s.org_id = l.org_id and s.phone = l.phone
      )
      and (
        (p_force and l.id = p_lead_id and l.status not in ('calling', 'do_not_call'))
        or (
          not p_force
          and l.status in ('queued', 'callback')
          and l.next_attempt_at <= p_now
          and (p_lead_id is null or l.id = p_lead_id)
        )
      )
    order by l.next_attempt_at nulls first
    limit p_limit
    for update of l skip locked
  )
  update public.leads l
  set status = 'calling',
      attempts = l.attempts + 1,
      last_called_at = now(),
      first_called_at = coalesce(l.first_called_at, now()),
      next_attempt_at = null
  from picked
  where l.id = picked.id
  returning l.*;
end $$;

-- Leads stuck in 'calling' (no webhook within 30 minutes) go back to the queue, or fail at 3 attempts.
create or replace function public.recover_stale_calls()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  update public.leads
  set status = case when attempts >= 3 then 'failed' else 'queued' end,
      next_attempt_at = case when attempts >= 3 then null else now() + interval '2 hours' end
  where status = 'calling' and last_called_at < now() - interval '30 minutes';
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- rate limiting
-- Fixed-window counter. Returns true when the request is allowed.
create or replace function public.hit_rate_limit(p_key text, p_window_secs integer, p_max integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare cur_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_secs) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_secs) then now() else r.window_start end
  returning hits into cur_hits;
  return cur_hits <= p_max;
end $$;

-- ---------------------------------------------------------------- usage
create or replace function public.org_usage(p_from timestamptz, p_to timestamptz)
returns table (org_id uuid, leads bigint, calls bigint, minutes numeric, visits bigint)
language sql stable security definer set search_path = ''
as $$
  select o.id,
    (select count(*) from public.leads l where l.org_id = o.id and l.created_at >= p_from and l.created_at < p_to),
    (select count(*) from public.calls c where c.org_id = o.id and c.created_at >= p_from and c.created_at < p_to),
    (select coalesce(round(sum(c.duration_secs) / 60.0, 1), 0) from public.calls c
       where c.org_id = o.id and c.created_at >= p_from and c.created_at < p_to),
    (select count(*) from public.site_visits v where v.org_id = o.id and v.created_at >= p_from and v.created_at < p_to)
  from public.organizations o
$$;

-- Server-only functions: not callable by browser roles.
revoke execute on function public.claim_leads_for_dispatch(integer, uuid, boolean, timestamptz) from public, anon, authenticated;
revoke execute on function public.recover_stale_calls() from public, anon, authenticated;
revoke execute on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.org_usage(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.claim_leads_for_dispatch(integer, uuid, boolean, timestamptz) to service_role;
grant execute on function public.recover_stale_calls() to service_role;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.org_usage(timestamptz, timestamptz) to service_role;

-- ---------------------------------------------------------------- storage
-- Private bucket for call recordings. No storage policies: only the server (service role) reads/writes,
-- and the browser gets short-lived signed URLs.
insert into storage.buckets (id, name, public)
values ('recordings', 'recordings', false)
on conflict (id) do nothing;
