-- Funções internas de gatilho não devem ser chamáveis pela API.
REVOKE EXECUTE ON FUNCTION public.check_enrollment_integrity() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_step_template_integrity() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_active_workspace_membership() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_contract_integrity() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_finance_payment() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_entity_event() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_finance_entry_change() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;

-- Visitantes não autenticados não precisam consultar membership/papel.
REVOKE EXECUTE ON FUNCTION public.is_workspace_member(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.workspace_role(uuid) FROM anon;

-- Segredos de conexão do WhatsApp: acesso exclusivo aos serviços internos.
DROP POLICY IF EXISTS "whatsapp_connection_secrets_no_client_access" ON public.whatsapp_connection_secrets;
CREATE POLICY "whatsapp_connection_secrets_no_client_access"
  ON public.whatsapp_connection_secrets
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);