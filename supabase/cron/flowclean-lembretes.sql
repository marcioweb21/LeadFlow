-- Agendador dos lembretes do FlowClean (roda a cada 5 minutos no Supabase).
--
-- ANTES de rodar:
--   1. Crie na Vercel (Settings → Environment Variables) a variável CRON_SECRET
--      com um texto longo e aleatório e faça um novo deploy.
--   2. Troque COLE_AQUI_O_CRON_SECRET abaixo pelo MESMO valor.
--   3. Rode este arquivo no SQL Editor do Supabase.
--
-- Para parar: select cron.unschedule('flowclean-lembretes');

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'flowclean-lembretes',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://leadflow.veazzy.site/api/public/flowclean/reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer COLE_AQUI_O_CRON_SECRET'
    ),
    body := '{}'::jsonb
  );
  $$
);
