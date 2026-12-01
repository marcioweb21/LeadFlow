-- FlowClean — controle dos lembretes de serviço enviados ao higienizador.
-- Cada lembrete (1 dia, 2 horas, 30 minutos) é enviado uma única vez por
-- serviço + horário + higienizador; se o serviço for remarcado ou trocar de
-- higienizador, os lembretes valem de novo para o novo horário/pessoa.
CREATE TABLE IF NOT EXISTS public.fc_reminder_log (
  service_id uuid NOT NULL REFERENCES public.fc_services(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('1d', '2h', '30m')),
  scheduled_start timestamptz NOT NULL,
  cleaner_id uuid NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (service_id, kind, scheduled_start, cleaner_id)
);
CREATE INDEX IF NOT EXISTS fc_reminder_log_sent_idx ON public.fc_reminder_log (sent_at);

ALTER TABLE public.fc_reminder_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fc_reminder_log FROM anon, authenticated;
GRANT ALL ON public.fc_reminder_log TO service_role;
