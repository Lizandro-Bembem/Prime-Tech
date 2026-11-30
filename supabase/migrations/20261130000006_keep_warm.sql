-- Mantém o servidor do site "acordado": a Netlify desliga as funções sem uso,
-- e a primeira visita depois disso demorava vários segundos.
select cron.unschedule(jobid) from cron.job where jobname = 'prime-tech-keep-warm';

select cron.schedule(
  'prime-tech-keep-warm',
  '*/4 * * * *',
  $job$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'prime_tech_site_url') || '/api/health',
    timeout_milliseconds := 15000
  );
  $job$
);
