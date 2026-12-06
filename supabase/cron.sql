-- Scheduler: run this ONCE in Supabase -> SQL Editor (not a migration, because it holds your URL + secret).
-- 1) Database -> Extensions: enable "pg_cron" and "pg_net" (or run the two lines below).
-- 2) Replace YOUR-APP-URL and YOUR-CRON-SECRET (the same value as CRON_SECRET in Vercel).

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Keep the secret in Supabase Vault instead of in the job text.
select vault.create_secret('YOUR-CRON-SECRET', 'cron_secret');
select vault.create_secret('https://YOUR-APP-URL', 'app_url');

create or replace function public.call_app(path text)
returns bigint
language sql security definer set search_path = ''
as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || path,
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$;
revoke execute on function public.call_app(text) from public, anon, authenticated;

-- Every minute: call queued leads.
select cron.schedule('dispatch-calls', '* * * * *', $$ select public.call_app('/api/cron/dispatch') $$);
-- Every 15 minutes: WhatsApp visit reminders (day before + 2 hours before).
select cron.schedule('visit-reminders', '*/15 * * * *', $$ select public.call_app('/api/cron/reminders') $$);
-- 20:00 IST = 14:30 UTC: daily summary to owners.
select cron.schedule('daily-summary', '30 14 * * *', $$ select public.call_app('/api/cron/daily-summary') $$);

-- Useful:
--   select * from cron.job;                                           -- list jobs
--   select * from cron.job_run_details order by start_time desc limit 20;
--   select * from net._http_response order by created desc limit 20; -- responses from the app
--   select cron.unschedule('dispatch-calls');                         -- stop a job
--   To change the URL later: select vault.update_secret((select id from vault.secrets where name='app_url'), 'https://new-url');
