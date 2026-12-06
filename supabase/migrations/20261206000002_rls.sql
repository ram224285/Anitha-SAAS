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
