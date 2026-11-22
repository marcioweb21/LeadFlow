-- Papéis usados pelo app (role_permissions, convites) que existiam no banco
-- hospedado pelo Lovable mas nunca foram salvos em migração.
-- Fica em arquivo próprio: um valor novo de enum só pode ser usado depois que
-- a transação que o criou termina.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'closer';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'ceo';
