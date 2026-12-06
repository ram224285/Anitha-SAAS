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
