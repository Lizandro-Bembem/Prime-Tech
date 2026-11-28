-- =====================================================================
-- Prime Tech — Agendador de notificações (backend)
--
-- A cada minuto o pg_cron verifica se existe alguma notificação vencida.
-- Só quando existe, o pg_net chama POST {site}/api/cron/dispatch com o
-- segredo CRON_SECRET. Nada depende de temporizadores no navegador.
--
-- ANTES de aplicar, crie os dois segredos no Vault (SQL Editor):
--   select vault.create_secret('https://SEU-SITE.com.br', 'prime_tech_site_url');
--   select vault.create_secret('<mesmo valor de CRON_SECRET>', 'prime_tech_cron_secret');
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'prime-tech-dispatch-notifications';

select cron.schedule(
  'prime-tech-dispatch-notifications',
  '* * * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'prime_tech_site_url') || '/api/cron/dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'prime_tech_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  )
  where exists (
    select 1 from public.notification_schedules
     where status = 'scheduled' and next_run_at is not null and next_run_at <= now()
  );
  $job$
);
