import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Camada de administração da plataforma Lead Flow.
 *
 * A verificação é feita no banco (`public.platform_admins` + `is_platform_admin()`),
 * nunca no frontend. Um usuário comum que chamar estas funções diretamente
 * recebe erro, mesmo manipulando URL, payload ou IDs.
 */
type Supa = { rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }> };

export async function isPlatformAdmin(supabase: Supa): Promise<boolean> {
  const { data } = await supabase.rpc("is_platform_admin");
  return data === true;
}

export const requirePlatformAdmin = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { supabase } = context as unknown as { supabase: Supa };
    if (!(await isPlatformAdmin(supabase))) {
      throw new Error("Acesso restrito à administração do Lead Flow.");
    }
    return next();
  });
