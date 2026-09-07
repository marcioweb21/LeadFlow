import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  ASSIGNABLE_ROLES,
  MODULES,
  MODULE_PERMISSIONS,
  requireWorkspaceAdmin,
  resolveAccess,
  type ModuleKey,
} from "@/lib/access-control";

type Supa = { from: (table: string) => any };

/** Acesso efetivo do usuário logado (usado pelo menu e pelos guards de tela). */
export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    return resolveAccess(supabase, userId);
  });

/** Matriz papel × módulo, para a tela de permissões. */
export const getRoleAccessMatrix = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as { supabase: Supa };
    const { data, error } = await supabase.from("role_permissions").select("role, permission");
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as { role: string; permission: string }[];

    const matrix = ASSIGNABLE_ROLES.map((role) => {
      const perms = rows.filter((r) => r.role === role).map((r) => r.permission);
      const full = perms.includes("*");
      return {
        role,
        full,
        modules: MODULES.map((m) => m.key).filter((key) => full || perms.includes(`module.${key}`)),
      };
    });

    return { modules: MODULES.map((m) => ({ ...m })), matrix };
  });

const setInput = z.object({
  role: z.enum(ASSIGNABLE_ROLES),
  module: z.string().min(1),
  enabled: z.boolean(),
});

/** Liga/desliga o acesso de um papel a um módulo. Somente owner/admin. */
export const setRoleModuleAccess = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAdmin])
  .inputValidator((input) => setInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as { supabase: Supa };
    const moduleKey = data.module as ModuleKey;
    if (!MODULES.some((m) => m.key === moduleKey)) throw new Error("Módulo inválido.");

    // O módulo controla a navegação; as permissões finas destravam os dados no banco.
    const permissions = [`module.${moduleKey}`, ...MODULE_PERMISSIONS[moduleKey]];

    if (data.enabled) {
      const { error } = await supabase
        .from("role_permissions")
        .upsert(
          permissions.map((permission) => ({ role: data.role, permission })),
          { onConflict: "role,permission" },
        );
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase
        .from("role_permissions")
        .delete()
        .eq("role", data.role)
        .in("permission", permissions);
      if (error) throw new Error(error.message);
    }

    return { ok: true };
  });
