
REVOKE EXECUTE ON FUNCTION public.log_client_task_activity() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.can_hard_delete(uuid) FROM PUBLIC, anon;
