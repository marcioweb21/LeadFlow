import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform-admin";
import { ASSIGNABLE_ROLES, MODULES, type ModuleKey } from "@/lib/access-control";

/**
 * Gestão de contas de toda a plataforma (tela /admin/usuarios).
 * Toda função exige administrador da plataforma, verificado no banco.
 */

const server = () => import("@/lib/platform-users.server");
const uuid = z.string().uuid();
const role = z.enum(ASSIGNABLE_ROLES);
const actorOf = (context: unknown) => (context as { userId: string }).userId;

export const listPlatformUsers = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async () => (await server()).listPlatformUsers());

export const createPlatformUser = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) =>
    z
      .object({
        email: z.string().trim().email("E-mail inválido"),
        fullName: z.string().trim().min(2, "Informe o nome").max(120),
        password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(72).optional(),
        orgId: uuid,
        role,
        platformAdmin: z.boolean().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data }) => (await server()).createPlatformUser(data));

export const addUserToWorkspace = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ userId: uuid, orgId: uuid, role }).parse(input))
  .handler(async ({ data }) => {
    await (await server()).addUserToWorkspace(data.userId, data.orgId, data.role);
    return { ok: true };
  });

export const setUserWorkspaceRole = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ userId: uuid, orgId: uuid, role }).parse(input))
  .handler(async ({ data }) => {
    await (await server()).setUserWorkspaceRole(data.userId, data.orgId, data.role);
    return { ok: true };
  });

export const removeUserFromWorkspace = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ userId: uuid, orgId: uuid }).parse(input))
  .handler(async ({ data }) => {
    await (await server()).removeUserFromWorkspace(data.userId, data.orgId);
    return { ok: true };
  });

export const setUserModule = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) =>
    z
      .object({
        userId: uuid,
        orgId: uuid,
        module: z.enum(MODULES.map((m) => m.key) as [ModuleKey, ...ModuleKey[]]),
        enabled: z.boolean().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { setUserModuleAccess } = await import("@/lib/access.server");
    await setUserModuleAccess(data.orgId, data.userId, data.module, data.enabled, actorOf(context));
    return { ok: true };
  });

export const resetUserModules = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ userId: uuid, orgId: uuid }).parse(input))
  .handler(async ({ data }) => {
    const { clearUserModuleAccess } = await import("@/lib/access.server");
    await clearUserModuleAccess(data.orgId, data.userId);
    return { ok: true };
  });

export const setUserBlocked = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ userId: uuid, blocked: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await (await server()).setUserBlocked(data.userId, data.blocked, actorOf(context));
    return { ok: true };
  });

export const setUserPassword = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) =>
    z.object({ userId: uuid, password: z.string().min(8, "Use pelo menos 8 caracteres").max(72) }).parse(input),
  )
  .handler(async ({ data }) => {
    await (await server()).setUserPassword(data.userId, data.password);
    return { ok: true };
  });

export const setPlatformAdmin = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ userId: uuid, enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await (await server()).setPlatformAdmin(data.userId, data.enabled, actorOf(context));
    return { ok: true };
  });

export const deletePlatformUser = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ userId: uuid, confirmEmail: z.string() }).parse(input))
  .handler(async ({ data, context }) => {
    const srv = await server();
    const { users } = await srv.listPlatformUsers();
    const target = users.find((u) => u.id === data.userId);
    if (!target) throw new Error("Conta não encontrada.");
    if (target.email.toLowerCase() !== data.confirmEmail.trim().toLowerCase())
      throw new Error("Digite o e-mail da conta exatamente para confirmar.");
    await srv.deletePlatformUser(data.userId, actorOf(context));
    return { ok: true };
  });
