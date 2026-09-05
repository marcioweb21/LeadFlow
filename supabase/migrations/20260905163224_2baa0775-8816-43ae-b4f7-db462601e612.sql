REVOKE ALL ON FUNCTION public.check_contract_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_entity_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_permission(text, uuid) FROM PUBLIC, anon;