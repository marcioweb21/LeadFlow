DROP INDEX IF EXISTS public.notifications_dedupe_uidx;
CREATE UNIQUE INDEX notifications_dedupe_uidx ON public.notifications (user_id, dedupe_key);