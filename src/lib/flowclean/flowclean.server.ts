/**
 * FlowClean — camada de dados (somente servidor).
 *
 * Todas as tabelas `fc_*` negam acesso pela Data API (RLS sem policies), então
 * toda leitura e escrita passa por aqui, com a chave de serviço, DEPOIS que o
 * contexto do usuário (organização, papel e higienizador vinculado) foi
 * resolvido. Cada consulta é sempre filtrada pela organização do contexto e,
 * para higienizadores, pelos serviços atribuídos a ele.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { notifyCleanerOfServiceSafe } from "./reminders.server";
import {
  canTransition,
  DEFAULT_CHECKLIST,
  DEFAULT_SERVICE_TYPES,
  effectiveStatus,
  PHOTO_MIME,
  MAX_PHOTO_BYTES,
  type FcRole,
  normalizeCpf,
  type ServiceItem,
  type ServiceStatus,
  type StoredStatus,
} from "./shared";

const BUCKET = "flowclean-media";

// As tabelas fc_* ainda não estão no types.ts gerado; o acesso é tipado pelos
// tipos de linha declarados abaixo.
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
type Untyped = any;
function db(): Untyped {
  return supabaseAdmin as Untyped;
}

/** Nome da empresa e do usuário para o cabeçalho do FlowClean. */
export async function getSessionInfo(ctx: FcContext) {
  const [{ data: org }, { data: profile }, { data: cleaner }] = await Promise.all([
    db().from("organizations").select("name").eq("id", ctx.orgId).maybeSingle(),
    db().from("profiles").select("full_name, email").eq("id", ctx.userId).maybeSingle(),
    // Higienizador: o nome exibido é o do cadastro dele na empresa, não o do
    // perfil da conta (que pode ser de outro uso, ex.: um nome de teste antigo).
    ctx.cleanerId
      ? db()
          .from("fc_cleaners")
          .select("full_name")
          .eq("organization_id", ctx.orgId)
          .eq("id", ctx.cleanerId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return {
    companyName: (org?.name as string | undefined) ?? "Empresa",
    userName:
      (cleaner?.full_name as string | undefined) ||
      (profile?.full_name as string | undefined) ||
      (profile?.email as string | undefined) ||
      "Usuário",
    userEmail: (profile?.email as string | undefined) ?? null,
  };
}

function fail(message: string): never {
  throw new Error(message);
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/* ============================== Contexto ============================== */

export type FcContext = {
  userId: string;
  orgId: string;
  role: FcRole;
  /** Higienizador vinculado ao usuário (obrigatório para o papel cleaner). */
  cleanerId: string | null;
  /** true quando é owner/admin do workspace e o FlowClean ainda não foi ativado. */
  pendingActivation: boolean;
};

async function workspaceAdminOrg(userId: string): Promise<string | null> {
  const { data: profile } = await db()
    .from("profiles")
    .select("organization_id")
    .eq("id", userId)
    .maybeSingle();
  const orgId = (profile?.organization_id as string | null) ?? null;
  if (!orgId) return null;
  const { data: member } = await db()
    .from("workspace_members")
    .select("role")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  return member && (member.role === "owner" || member.role === "admin") ? orgId : null;
}

type FcOption = {
  orgId: string;
  role: FcRole;
  cleanerId: string | null;
  pendingActivation: boolean;
};

/**
 * Empresas do FlowClean que o usuário pode usar: as que ele é membro ativo e,
 * se for owner/admin de um workspace do LeadFlow que ainda não ativou o
 * FlowClean, essa empresa (para ativar).
 */
async function fcOptions(userId: string): Promise<FcOption[]> {
  const { data: members } = await db()
    .from("fc_members")
    .select("organization_id, role, created_at")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at");
  const rows = (members ?? []) as { organization_id: string; role: FcRole }[];

  const cleanerOrgs = rows.filter((m) => m.role === "cleaner").map((m) => m.organization_id);
  const cleaners = cleanerOrgs.length
    ? (((
        await db()
          .from("fc_cleaners")
          .select("id, organization_id, status")
          .eq("user_id", userId)
          .in("organization_id", cleanerOrgs)
      ).data ?? []) as { id: string; organization_id: string; status: string }[])
    : [];

  const options: FcOption[] = [];
  for (const m of rows) {
    if (m.role === "cleaner") {
      // Higienizador só entra se o cadastro dele naquela empresa estiver ativo.
      const c = cleaners.find((x) => x.organization_id === m.organization_id);
      if (!c || c.status !== "active") continue;
      options.push({
        orgId: m.organization_id,
        role: "cleaner",
        cleanerId: c.id,
        pendingActivation: false,
      });
    } else {
      options.push({
        orgId: m.organization_id,
        role: m.role,
        cleanerId: null,
        pendingActivation: false,
      });
    }
  }

  // Admin geral da plataforma: entra como administrador em qualquer empresa que
  // já usa o FlowClean, sem precisar ser adicionado por ela.
  const { data: platformAdmin } = await db()
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (platformAdmin) {
    const { data: active } = await db()
      .from("fc_members")
      .select("organization_id")
      .eq("status", "active")
      .in("role", ["admin", "manager"]);
    const orgIds = new Set(
      ((active ?? []) as { organization_id: string }[]).map((r) => r.organization_id),
    );
    for (const orgId of orgIds) {
      const existing = options.find((o) => o.orgId === orgId);
      if (!existing)
        options.push({ orgId, role: "admin", cleanerId: null, pendingActivation: false });
      else if (existing.role !== "admin")
        Object.assign(existing, { role: "admin", cleanerId: null });
    }
  }

  const own = await workspaceAdminOrg(userId);
  if (own && !options.some((o) => o.orgId === own))
    options.push({ orgId: own, role: "admin", cleanerId: null, pendingActivation: true });
  return options;
}

/** Resolve o acesso do usuário ao FlowClean na empresa escolhida. `null` = sem acesso. */
export async function resolveFcContext(userId: string): Promise<FcContext | null> {
  const [options, { data: profile }] = await Promise.all([
    fcOptions(userId),
    db()
      .from("profiles")
      .select("fc_organization_id, organization_id")
      .eq("id", userId)
      .maybeSingle(),
  ]);
  if (!options.length) return null;
  const chosen =
    options.find((o) => o.orgId === profile?.fc_organization_id) ??
    // Sem escolha: a empresa do LeadFlow em uso, se tiver FlowClean ativo nela.
    options.find((o) => o.orgId === profile?.organization_id && !o.pendingActivation) ??
    options.find((o) => !o.pendingActivation) ??
    options[0]!;
  return { userId, ...chosen };
}

/** Lista as empresas do FlowClean do usuário para a troca de organização. */
export async function listFcOrganizations(userId: string) {
  const [options, current] = await Promise.all([fcOptions(userId), resolveFcContext(userId)]);
  const { data: orgs } = await db()
    .from("organizations")
    .select("id, name")
    .in("id", options.map((o) => o.orgId).concat(["00000000-0000-0000-0000-000000000000"]));
  const names = new Map(
    ((orgs ?? []) as { id: string; name: string }[]).map((o) => [o.id, o.name]),
  );
  return options
    .map((o) => ({
      orgId: o.orgId,
      name: names.get(o.orgId) ?? "Empresa",
      role: o.role,
      pendingActivation: o.pendingActivation,
      current: o.orgId === current?.orgId,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** Troca a empresa do FlowClean em uso (só entre as que o usuário tem acesso). */
export async function switchFcOrganization(userId: string, orgId: string) {
  const options = await fcOptions(userId);
  const target = options.find((o) => o.orgId === orgId);
  if (!target) fail("Você não tem acesso ao FlowClean desta empresa.");
  check(await db().from("profiles").update({ fc_organization_id: orgId }).eq("id", userId));
  return { ok: true, role: target.role };
}

export async function activateFlowClean(ctx: FcContext) {
  if (!ctx.pendingActivation) return;
  check(
    await db().from("fc_members").upsert(
      {
        organization_id: ctx.orgId,
        user_id: ctx.userId,
        role: "admin",
        status: "active",
        created_by: ctx.userId,
      },
      { onConflict: "organization_id,user_id" },
    ),
  );
  await ensureDefaults(ctx.orgId);
}

/** Cria tipos de serviço e checklist padrão na primeira utilização. */
export async function ensureDefaults(orgId: string) {
  const { count: typeCount } = await db()
    .from("fc_service_types")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId);
  if (!typeCount) {
    check(
      await db()
        .from("fc_service_types")
        .insert(
          DEFAULT_SERVICE_TYPES.map((name, position) => ({
            organization_id: orgId,
            name,
            position,
          })),
        ),
    );
  }

  const { count: stageCount } = await db()
    .from("fc_checklist_stages")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId);
  if (!stageCount) {
    for (const [stagePos, stage] of DEFAULT_CHECKLIST.entries()) {
      const created = check(
        await db()
          .from("fc_checklist_stages")
          .insert({ organization_id: orgId, name: stage.stage, position: stagePos })
          .select("id")
          .single(),
      ) as { id: string };
      check(
        await db()
          .from("fc_checklist_template_items")
          .insert(
            stage.items.map((label, position) => ({
              organization_id: orgId,
              stage_id: created.id,
              label,
              required: true,
              position,
            })),
          ),
      );
    }
  }
}

export function requireRole(ctx: FcContext, roles: FcRole[]) {
  if (!roles.includes(ctx.role)) fail("Você não tem permissão para esta ação.");
}

/** Lista os produtos da plataforma que o usuário pode abrir. */
export async function listUserProducts(userId: string) {
  const [{ data: memberships }, fc] = await Promise.all([
    db()
      .from("workspace_members")
      .select("organization_id")
      .eq("user_id", userId)
      .eq("status", "active")
      .limit(1),
    resolveFcContext(userId),
  ]);
  const hasLeadflow = (memberships ?? []).length > 0;
  return {
    leadflow: hasLeadflow,
    flowclean: fc ? { role: fc.role, pendingActivation: fc.pendingActivation } : null,
  };
}

/* ============================== Mídia ============================== */

async function signPaths(paths: string[], expiresIn = 3600): Promise<Map<string, string>> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  if (unique.length === 0) return new Map();
  const { data } = await db().storage.from(BUCKET).createSignedUrls(unique, expiresIn);
  const map = new Map<string, string>();
  for (const item of (data ?? []) as { path: string | null; signedUrl: string | null }[]) {
    if (item.path && item.signedUrl) map.set(item.path, item.signedUrl);
  }
  return map;
}

function extFor(contentType: string) {
  return (
    {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/heic": "heic",
      "image/heif": "heif",
    }[contentType] ?? "jpg"
  );
}

export async function createUploadSlot(
  ctx: FcContext,
  input: { target: "service" | "cleaner"; targetId: string; contentType: string; size: number },
) {
  if (!PHOTO_MIME.includes(input.contentType))
    fail("Formato de imagem não suportado. Use JPG, PNG, WEBP ou HEIC.");
  if (input.size <= 0 || input.size > MAX_PHOTO_BYTES)
    fail("Cada imagem pode ter no máximo 10 MB.");

  if (input.target === "service") {
    await loadServiceForCtx(ctx, input.targetId);
  } else {
    requireRole(ctx, ["admin", "manager"]);
    await loadCleaner(ctx, input.targetId);
  }

  const folder = input.target === "service" ? "services" : "cleaners";
  const path = `${ctx.orgId}/${folder}/${input.targetId}/${crypto.randomUUID()}.${extFor(input.contentType)}`;
  const { data, error } = await db().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) fail(error?.message ?? "Não foi possível preparar o envio da imagem.");
  return { path, token: data.token as string };
}

async function assertUploaded(path: string) {
  const folder = path.slice(0, path.lastIndexOf("/"));
  const name = path.slice(path.lastIndexOf("/") + 1);
  const { data } = await db().storage.from(BUCKET).list(folder, { search: name, limit: 1 });
  if (!data || !(data as { name: string }[]).some((f) => f.name === name))
    fail("Imagem não encontrada no armazenamento.");
}

/* ============================== Higienizadores ============================== */

type CleanerRow = {
  id: string;
  organization_id: string;
  user_id: string | null;
  full_name: string;
  phone: string | null;
  email: string | null;
  photo_path: string | null;
  birth_date: string | null;
  address: string | null;
  notes: string | null;
  cpf: string | null;
  mei: string | null;
  service_region: string | null;
  status: "active" | "inactive";
  created_at: string;
};

async function loadCleaner(ctx: FcContext, cleanerId: string): Promise<CleanerRow> {
  const { data } = await db()
    .from("fc_cleaners")
    .select("*")
    .eq("organization_id", ctx.orgId)
    .eq("id", cleanerId)
    .maybeSingle();
  if (!data) fail("Higienizador não encontrado.");
  return data as CleanerRow;
}

export async function listCleaners(ctx: FcContext, opts: { includeInactive: boolean }) {
  requireRole(ctx, ["admin", "manager"]);
  let q = db().from("fc_cleaners").select("*").eq("organization_id", ctx.orgId).order("full_name");
  if (!opts.includeInactive) q = q.eq("status", "active");
  const cleaners = (check(await q) ?? []) as CleanerRow[];

  const ids = cleaners.map((c) => c.id);
  const services = ids.length
    ? ((check(
        await db()
          .from("fc_services")
          .select("cleaner_id, status, scheduled_end, postponed_without_date")
          .eq("organization_id", ctx.orgId)
          .in("cleaner_id", ids),
      ) ?? []) as {
        cleaner_id: string;
        status: string;
        scheduled_end: string;
        postponed_without_date: boolean;
      }[])
    : [];
  const urls = await signPaths(cleaners.map((c) => c.photo_path ?? ""));

  return cleaners.map((c) => {
    const mine = services.filter((s) => s.cleaner_id === c.id);
    return {
      ...c,
      photo_url: c.photo_path ? (urls.get(c.photo_path) ?? null) : null,
      has_access: Boolean(c.user_id),
      done_count: mine.filter((s) => s.status === "finished").length,
      pending_count: mine.filter((s) => s.status !== "finished").length,
      overdue_count: mine.filter((s) => effectiveStatus(s) === "overdue").length,
    };
  });
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  // `eq`, não `ilike`: "_" e "%" em e-mails não podem virar curingas.
  const { data } = await db()
    .from("profiles")
    .select("id")
    .eq("email", email.trim().toLowerCase())
    .limit(1);
  return ((data ?? []) as { id: string }[])[0]?.id ?? null;
}

/** Cria (ou vincula) a conta de acesso do higienizador. */
async function provisionAccess(
  ctx: FcContext,
  input: {
    email: string;
    fullName: string;
    password?: string | undefined;
  },
): Promise<string> {
  const email = input.email.trim().toLowerCase();
  let userId = await findUserIdByEmail(email);
  if (!userId) {
    if (!input.password || input.password.length < 8)
      fail("A senha precisa ter pelo menos 8 caracteres.");
    const { data, error } = await db().auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName },
    });
    if (error || !data?.user) fail(error?.message ?? "Não foi possível criar o acesso.");
    userId = data.user.id as string;
  }

  // A mesma pessoa pode atuar em várias empresas; só não pode ter dois papéis
  // na mesma empresa.
  const { data: existing } = await db()
    .from("fc_members")
    .select("role, status")
    .eq("organization_id", ctx.orgId)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing && existing.status === "active" && existing.role !== "cleaner")
    fail("Este e-mail já pertence a um administrador ou gestor do FlowClean desta empresa.");

  check(
    await db().from("fc_members").upsert(
      {
        organization_id: ctx.orgId,
        user_id: userId,
        role: "cleaner",
        status: "active",
        created_by: ctx.userId,
      },
      { onConflict: "organization_id,user_id" },
    ),
  );
  return userId;
}

export type CleanerInput = {
  fullName: string;
  phone?: string | null | undefined;
  email?: string | null | undefined;
  birthDate?: string | null | undefined;
  address?: string | null | undefined;
  notes?: string | null | undefined;
  /** CPF (só dígitos ou formatado; é normalizado para 11 dígitos). */
  cpf?: string | null | undefined;
  /** MEI — CNPJ do microempreendedor individual, quando houver. */
  mei?: string | null | undefined;
  /** Região em que o profissional atende (texto livre). */
  serviceRegion?: string | null | undefined;
  status: "active" | "inactive";
};

function cleanerColumns(input: CleanerInput) {
  return {
    full_name: input.fullName.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    birth_date: input.birthDate || null,
    address: input.address?.trim() || null,
    notes: input.notes?.trim() || null,
    cpf: normalizeCpf(input.cpf),
    mei: input.mei?.trim() || null,
    service_region: input.serviceRegion?.trim() || null,
    status: input.status,
  };
}

export async function createCleaner(
  ctx: FcContext,
  input: CleanerInput & { access: "none" | "password"; password?: string | undefined },
) {
  requireRole(ctx, ["admin", "manager"]);
  let userId: string | null = null;
  if (input.access !== "none") {
    if (!input.email) fail("Informe o e-mail para criar o acesso do higienizador.");
    userId = await provisionAccess(ctx, {
      email: input.email,
      fullName: input.fullName,
      password: input.password,
    });
    const { data: dup } = await db()
      .from("fc_cleaners")
      .select("id")
      .eq("organization_id", ctx.orgId)
      .eq("user_id", userId)
      .maybeSingle();
    if (dup) fail("Já existe um higienizador com este acesso.");
  }
  const row = check(
    await db()
      .from("fc_cleaners")
      .insert({
        organization_id: ctx.orgId,
        user_id: userId,
        created_by: ctx.userId,
        ...cleanerColumns(input),
      })
      .select("id")
      .single(),
  ) as { id: string };
  if (userId && input.status === "inactive") {
    await db()
      .from("fc_members")
      .update({ status: "inactive" })
      .eq("organization_id", ctx.orgId)
      .eq("user_id", userId);
  }
  return row;
}

export async function updateCleaner(ctx: FcContext, cleanerId: string, input: CleanerInput) {
  requireRole(ctx, ["admin", "manager"]);
  const current = await loadCleaner(ctx, cleanerId);
  check(
    await db()
      .from("fc_cleaners")
      .update(cleanerColumns(input))
      .eq("organization_id", ctx.orgId)
      .eq("id", cleanerId),
  );
  if (current.user_id && current.status !== input.status)
    await syncCleanerAccess(ctx, current.user_id, input.status);
  return { ok: true };
}

async function syncCleanerAccess(ctx: FcContext, userId: string, status: "active" | "inactive") {
  const res = await db()
    .from("fc_members")
    .update({ status })
    .eq("organization_id", ctx.orgId)
    .eq("user_id", userId)
    .eq("role", "cleaner");
  if (res.error) fail(res.error.message);
}

export async function setCleanerStatus(
  ctx: FcContext,
  cleanerId: string,
  status: "active" | "inactive",
) {
  requireRole(ctx, ["admin", "manager"]);
  const current = await loadCleaner(ctx, cleanerId);
  if (current.user_id) await syncCleanerAccess(ctx, current.user_id, status);
  check(
    await db()
      .from("fc_cleaners")
      .update({ status })
      .eq("organization_id", ctx.orgId)
      .eq("id", cleanerId),
  );
  return { ok: true };
}

export async function grantCleanerAccess(
  ctx: FcContext,
  cleanerId: string,
  input: { email: string; password?: string | undefined },
) {
  requireRole(ctx, ["admin", "manager"]);
  const cleaner = await loadCleaner(ctx, cleanerId);
  if (cleaner.user_id) fail("Este higienizador já possui acesso.");
  const userId = await provisionAccess(ctx, {
    email: input.email,
    fullName: cleaner.full_name,
    password: input.password,
  });
  check(
    await db()
      .from("fc_cleaners")
      .update({ user_id: userId, email: input.email.trim().toLowerCase() })
      .eq("organization_id", ctx.orgId)
      .eq("id", cleanerId),
  );
  if (cleaner.status === "inactive") await syncCleanerAccess(ctx, userId, "inactive");
  return { ok: true };
}

export async function setCleanerPhoto(ctx: FcContext, cleanerId: string, path: string) {
  requireRole(ctx, ["admin", "manager"]);
  const cleaner = await loadCleaner(ctx, cleanerId);
  if (!path.startsWith(`${ctx.orgId}/cleaners/${cleanerId}/`)) fail("Caminho de imagem inválido.");
  await assertUploaded(path);
  check(
    await db()
      .from("fc_cleaners")
      .update({ photo_path: path })
      .eq("organization_id", ctx.orgId)
      .eq("id", cleanerId),
  );
  if (cleaner.photo_path && cleaner.photo_path !== path) {
    await db().storage.from(BUCKET).remove([cleaner.photo_path]);
  }
  return { ok: true };
}

export async function getCleanerProfile(ctx: FcContext, cleanerId: string) {
  requireRole(ctx, ["admin", "manager"]);
  const cleaner = await loadCleaner(ctx, cleanerId);
  const services = await listServices(ctx, { cleanerId });
  const urls = await signPaths([cleaner.photo_path ?? ""]);
  const count = (s: ServiceStatus) => services.filter((x) => x.effective_status === s).length;
  return {
    cleaner: {
      ...cleaner,
      photo_url: cleaner.photo_path ? (urls.get(cleaner.photo_path) ?? null) : null,
      has_access: Boolean(cleaner.user_id),
    },
    stats: {
      total: services.length,
      scheduled: count("not_started"),
      in_progress: count("in_progress"),
      finished: count("finished"),
      postponed: count("postponed"),
      overdue: count("overdue"),
    },
    services,
  };
}

/**
 * Exclui o cadastro do higienizador por completo: ficha, fotos, convites,
 * vínculo com a empresa e — quando a conta existe só para isso — o próprio
 * login. Os serviços já agendados/realizados continuam no histórico da empresa,
 * apenas sem higienizador. Só administradores.
 */
export async function deleteCleaner(ctx: FcContext, cleanerId: string) {
  requireRole(ctx, ["admin"]);
  const cleaner = await loadCleaner(ctx, cleanerId);

  const { count: servicesKept } = await db()
    .from("fc_services")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ctx.orgId)
    .eq("cleaner_id", cleanerId);

  // Fotos do cadastro no armazenamento.
  const folder = `${ctx.orgId}/cleaners/${cleanerId}`;
  const { data: files } = await db().storage.from(BUCKET).list(folder, { limit: 1000 });
  const paths = ((files ?? []) as { name: string }[]).map((f) => `${folder}/${f.name}`);
  if (cleaner.photo_path && !paths.includes(cleaner.photo_path)) paths.push(cleaner.photo_path);
  if (paths.length) await db().storage.from(BUCKET).remove(paths);

  // Ficha (convites ligados a ela saem junto; serviços ficam sem higienizador).
  check(
    await db().from("fc_cleaners").delete().eq("organization_id", ctx.orgId).eq("id", cleanerId),
  );

  let accountRemoved = false;
  const userId = cleaner.user_id;
  if (userId) {
    await db()
      .from("fc_members")
      .delete()
      .eq("organization_id", ctx.orgId)
      .eq("user_id", userId)
      .eq("role", "cleaner");

    // O login só é apagado se não servir a mais nada (outra empresa, LeadFlow, admin da plataforma).
    const [otherFc, workspace, platform, otherCleaner] = await Promise.all([
      db().from("fc_members").select("id", { count: "exact", head: true }).eq("user_id", userId),
      db()
        .from("workspace_members")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      db()
        .from("platform_admins")
        .select("user_id", { count: "exact", head: true })
        .eq("user_id", userId),
      db().from("fc_cleaners").select("id", { count: "exact", head: true }).eq("user_id", userId),
    ]);
    // Na dúvida (erro na consulta), o login é preservado.
    const checks = [otherFc, workspace, platform, otherCleaner];
    const inUse = checks.some((r) => r.error || (r.count ?? 0) > 0);
    if (!inUse) {
      await db().from("push_subscriptions").delete().eq("user_id", userId);
      const { error } = await db().auth.admin.deleteUser(userId);
      if (error) fail(`Cadastro excluído, mas não foi possível remover o login: ${error.message}`);
      accountRemoved = true;
    }
  }
  return { ok: true, accountRemoved, servicesKept: servicesKept ?? 0 };
}

/* ===================== Convite de higienizador por link ===================== */

const INVITE_DAYS = 7;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function newInviteToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

type InviteRow = {
  id: string;
  organization_id: string;
  cleaner_id: string | null;
  label: string | null;
  expires_at: string;
  revoked_at: string | null;
  used_at: string | null;
};

/** Convite ainda utilizável (não usado, não revogado, não vencido) a partir do token do link. */
async function findUsableInvite(token: string): Promise<InviteRow | null> {
  const { data } = await db()
    .from("fc_cleaner_invites")
    .select("id, organization_id, cleaner_id, label, expires_at, revoked_at, used_at")
    .eq("token_hash", await sha256Hex(token))
    .maybeSingle();
  const invite = data as InviteRow | null;
  if (!invite || invite.revoked_at || invite.used_at) return null;
  if (new Date(invite.expires_at).getTime() <= Date.now()) return null;
  return invite;
}

/**
 * Gera um link de cadastro para o higienizador. O token aparece só nesta
 * resposta; no banco fica apenas o hash.
 */
export async function createCleanerInvite(
  ctx: FcContext,
  input: { label?: string | null | undefined; cleanerId?: string | null | undefined },
  origin: string,
) {
  requireRole(ctx, ["admin", "manager"]);
  if (input.cleanerId) {
    const cleaner = await loadCleaner(ctx, input.cleanerId);
    if (cleaner.user_id) fail("Este higienizador já possui acesso.");
  }
  const token = newInviteToken();
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  check(
    await db()
      .from("fc_cleaner_invites")
      .insert({
        organization_id: ctx.orgId,
        token_hash: await sha256Hex(token),
        label: input.label?.trim() || null,
        cleaner_id: input.cleanerId ?? null,
        created_by: ctx.userId,
        expires_at: expiresAt,
      }),
  );
  return { url: `${origin}/flowclean/convite/${token}`, expiresAt };
}

/** Convites ainda abertos da empresa (o link em si não é recuperável). */
export async function listCleanerInvites(ctx: FcContext) {
  requireRole(ctx, ["admin", "manager"]);
  const rows = (check(
    await db()
      .from("fc_cleaner_invites")
      .select("id, label, cleaner_id, expires_at, created_at")
      .eq("organization_id", ctx.orgId)
      .is("used_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }),
  ) ?? []) as {
    id: string;
    label: string | null;
    cleaner_id: string | null;
    expires_at: string;
    created_at: string;
  }[];
  return rows;
}

export async function revokeCleanerInvite(ctx: FcContext, inviteId: string) {
  requireRole(ctx, ["admin", "manager"]);
  check(
    await db()
      .from("fc_cleaner_invites")
      .update({ revoked_at: new Date().toISOString() })
      .eq("organization_id", ctx.orgId)
      .eq("id", inviteId)
      .is("used_at", null),
  );
  return { ok: true };
}

/** Público: o que a ficha de cadastro mostra antes do envio (sem dados sensíveis). */
export async function checkCleanerInvite(token: string) {
  const invite = await findUsableInvite(token);
  if (!invite) {
    return {
      valid: false as const,
      reason: "Este convite expirou, já foi usado ou foi cancelado. Peça um novo link à empresa.",
    };
  }
  const [{ data: org }, { data: cleaner }] = await Promise.all([
    db().from("organizations").select("name").eq("id", invite.organization_id).maybeSingle(),
    invite.cleaner_id
      ? db()
          .from("fc_cleaners")
          .select("full_name, phone, email, address, birth_date, service_region")
          .eq("organization_id", invite.organization_id)
          .eq("id", invite.cleaner_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return {
    valid: true as const,
    companyName: (org?.name as string | undefined) ?? "Empresa",
    prefill: {
      fullName: (cleaner?.full_name as string | undefined) ?? invite.label ?? "",
      phone: (cleaner?.phone as string | undefined) ?? "",
      email: (cleaner?.email as string | undefined) ?? "",
      address: (cleaner?.address as string | undefined) ?? "",
      birthDate: (cleaner?.birth_date as string | undefined) ?? "",
      serviceRegion: (cleaner?.service_region as string | undefined) ?? "",
    },
  };
}

export type CleanerSignupInput = {
  token: string;
  fullName: string;
  email: string;
  password: string;
  phone?: string | null | undefined;
  cpf?: string | null | undefined;
  mei?: string | null | undefined;
  serviceRegion?: string | null | undefined;
  birthDate?: string | null | undefined;
  address?: string | null | undefined;
};

/**
 * Público: o higienizador preenche a ficha do convite. Cria a conta com o
 * e-mail e a senha escolhidos, vincula à empresa como higienizador e cria (ou
 * completa) o cadastro, que passa a aparecer na lista da empresa.
 */
export async function registerCleanerFromInvite(input: CleanerSignupInput) {
  const invite = await findUsableInvite(input.token);
  if (!invite)
    fail("Este convite expirou, já foi usado ou foi cancelado. Peça um novo link à empresa.");

  const email = input.email.trim().toLowerCase();
  // Nunca vincula uma conta que já existe: quem tem o link não prova ser dono dela.
  if (await findUserIdByEmail(email))
    fail(
      "Já existe uma conta com este e-mail. Use outro e-mail ou peça ao administrador para liberar o acesso.",
    );
  const cpf = normalizeCpf(input.cpf);

  // Reserva o convite antes de criar qualquer coisa: duas pessoas abrindo o
  // mesmo link ao mesmo tempo não conseguem usar os dois.
  const { data: claimed } = await db()
    .from("fc_cleaner_invites")
    .update({ used_at: new Date().toISOString() })
    .eq("id", invite.id)
    .is("used_at", null)
    .is("revoked_at", null)
    .select("id");
  if (!claimed || (claimed as unknown[]).length === 0)
    fail("Este convite acabou de ser usado. Peça um novo link à empresa.");

  const release = async () => {
    await db().from("fc_cleaner_invites").update({ used_at: null }).eq("id", invite.id);
  };

  let userId: string | null = null;
  let insertedCleanerId: string | null = null;
  try {
    const created = await db().auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName.trim() },
    });
    if (created.error || !created.data?.user)
      fail(created.error?.message ?? "Não foi possível criar o acesso.");
    userId = created.data.user.id as string;

    const columns = {
      full_name: input.fullName.trim(),
      phone: input.phone?.trim() || null,
      email,
      birth_date: input.birthDate || null,
      address: input.address?.trim() || null,
      cpf,
      mei: input.mei?.trim() || null,
      service_region: input.serviceRegion?.trim() || null,
      user_id: userId,
      status: "active",
    };

    let cleanerId: string;
    if (invite.cleaner_id) {
      const { data: existing } = await db()
        .from("fc_cleaners")
        .select("id, user_id")
        .eq("organization_id", invite.organization_id)
        .eq("id", invite.cleaner_id)
        .maybeSingle();
      if (!existing) fail("O cadastro ligado a este convite não existe mais.");
      if (existing.user_id) fail("Este higienizador já possui acesso.");
      check(
        await db()
          .from("fc_cleaners")
          .update(columns)
          .eq("organization_id", invite.organization_id)
          .eq("id", invite.cleaner_id),
      );
      cleanerId = invite.cleaner_id;
    } else {
      const row = check(
        await db()
          .from("fc_cleaners")
          .insert({ organization_id: invite.organization_id, created_by: null, ...columns })
          .select("id")
          .single(),
      ) as { id: string };
      cleanerId = row.id;
      insertedCleanerId = row.id;
    }

    check(
      await db().from("fc_members").upsert(
        {
          organization_id: invite.organization_id,
          user_id: userId,
          role: "cleaner",
          status: "active",
        },
        { onConflict: "organization_id,user_id" },
      ),
    );
    check(
      await db()
        .from("fc_cleaner_invites")
        .update({ used_cleaner_id: cleanerId })
        .eq("id", invite.id),
    );
    return { ok: true as const };
  } catch (e) {
    // Desfaz o que foi criado para o link poder ser usado de novo.
    if (insertedCleanerId) await db().from("fc_cleaners").delete().eq("id", insertedCleanerId);
    else if (invite.cleaner_id && userId)
      await db().from("fc_cleaners").update({ user_id: null }).eq("id", invite.cleaner_id);
    if (userId) await db().auth.admin.deleteUser(userId);
    await release();
    throw e;
  }
}

/* ============================== Clientes ============================== */

export type CustomerInput = {
  name: string;
  phone?: string | null | undefined;
  email?: string | null | undefined;
  address?: string | null | undefined;
  notes?: string | null | undefined;
  mapsUrl?: string | null | undefined;
};

function customerColumns(input: CustomerInput) {
  return {
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    address: input.address?.trim() || null,
    notes: input.notes?.trim() || null,
    // Só altera o link quando ele vem no pedido (telas antigas não o enviam).
    ...(input.mapsUrl !== undefined ? { maps_url: input.mapsUrl?.trim() || null } : {}),
  };
}

export async function listCustomers(ctx: FcContext, search?: string) {
  requireRole(ctx, ["admin", "manager"]);
  let q = db()
    .from("fc_customers")
    .select("*")
    .eq("organization_id", ctx.orgId)
    .order("name")
    .limit(1000);
  if (search?.trim()) {
    const s = `%${search.replace(/[,()"'\\%_*.]/g, " ").trim()}%`;
    q = q.or(`name.ilike.${s},phone.ilike.${s},email.ilike.${s}`);
  }
  const customers = (check(await q) ?? []) as {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    notes: string | null;
    maps_url: string | null;
  }[];
  const ids = customers.map((c) => c.id);
  const services = ids.length
    ? ((check(
        await db()
          .from("fc_services")
          .select("customer_id, scheduled_start")
          .eq("organization_id", ctx.orgId)
          .in("customer_id", ids),
      ) ?? []) as { customer_id: string; scheduled_start: string }[])
    : [];
  return customers.map((c) => {
    const mine = services.filter((s) => s.customer_id === c.id);
    const last =
      mine
        .map((s) => s.scheduled_start)
        .sort()
        .at(-1) ?? null;
    return { ...c, service_count: mine.length, last_service_at: last };
  });
}

export async function createCustomer(ctx: FcContext, input: CustomerInput) {
  requireRole(ctx, ["admin", "manager"]);
  return check(
    await db()
      .from("fc_customers")
      .insert({ organization_id: ctx.orgId, created_by: ctx.userId, ...customerColumns(input) })
      .select("*")
      .single(),
  ) as { id: string; name: string; phone: string | null; address: string | null };
}

export async function updateCustomer(ctx: FcContext, customerId: string, input: CustomerInput) {
  requireRole(ctx, ["admin", "manager"]);
  check(
    await db()
      .from("fc_customers")
      .update(customerColumns(input))
      .eq("organization_id", ctx.orgId)
      .eq("id", customerId),
  );
  return { ok: true };
}

export async function deleteCustomer(ctx: FcContext, customerId: string) {
  requireRole(ctx, ["admin", "manager"]);
  const { count } = await db()
    .from("fc_services")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ctx.orgId)
    .eq("customer_id", customerId);
  if (count) fail("Este cliente possui serviços cadastrados e não pode ser excluído.");
  check(
    await db().from("fc_customers").delete().eq("organization_id", ctx.orgId).eq("id", customerId),
  );
  return { ok: true };
}

/* ============================== Tipos de serviço ============================== */

export async function listServiceTypes(ctx: FcContext, includeInactive = false) {
  let q = db()
    .from("fc_service_types")
    .select("*")
    .eq("organization_id", ctx.orgId)
    .order("position");
  if (!includeInactive) q = q.eq("active", true);
  return (check(await q) ?? []) as {
    id: string;
    name: string;
    position: number;
    active: boolean;
  }[];
}

export async function saveServiceType(
  ctx: FcContext,
  input: { id?: string | undefined; name: string; active: boolean },
) {
  requireRole(ctx, ["admin"]);
  if (input.id) {
    check(
      await db()
        .from("fc_service_types")
        .update({ name: input.name.trim(), active: input.active })
        .eq("organization_id", ctx.orgId)
        .eq("id", input.id),
    );
    return { ok: true };
  }
  const existing = await listServiceTypes(ctx, true);
  check(
    await db().from("fc_service_types").insert({
      organization_id: ctx.orgId,
      name: input.name.trim(),
      active: input.active,
      position: existing.length,
    }),
  );
  return { ok: true };
}

export async function deleteServiceType(ctx: FcContext, id: string) {
  requireRole(ctx, ["admin"]);
  // Serviços guardam o nome do tipo; a referência vira NULL e o histórico é preservado.
  check(await db().from("fc_service_types").delete().eq("organization_id", ctx.orgId).eq("id", id));
  return { ok: true };
}

async function reorder(
  table: string,
  orgId: string,
  ids: string[],
  extra?: Record<string, string>,
) {
  for (const [position, id] of ids.entries()) {
    let q = db().from(table).update({ position }).eq("organization_id", orgId).eq("id", id);
    for (const [k, v] of Object.entries(extra ?? {})) q = q.eq(k, v);
    check(await q);
  }
}

export async function reorderServiceTypes(ctx: FcContext, ids: string[]) {
  requireRole(ctx, ["admin"]);
  await reorder("fc_service_types", ctx.orgId, ids);
  return { ok: true };
}

/* ============================== Checklist padrão ============================== */

export async function getChecklistTemplate(ctx: FcContext) {
  requireRole(ctx, ["admin"]);
  const stages = (check(
    await db()
      .from("fc_checklist_stages")
      .select("*")
      .eq("organization_id", ctx.orgId)
      .order("position"),
  ) ?? []) as { id: string; name: string; position: number }[];
  const items = (check(
    await db()
      .from("fc_checklist_template_items")
      .select("*")
      .eq("organization_id", ctx.orgId)
      .order("position"),
  ) ?? []) as {
    id: string;
    stage_id: string;
    label: string;
    required: boolean;
    position: number;
  }[];
  return stages.map((s) => ({ ...s, items: items.filter((i) => i.stage_id === s.id) }));
}

export async function saveChecklistStage(
  ctx: FcContext,
  input: { id?: string | undefined; name: string },
) {
  requireRole(ctx, ["admin"]);
  if (input.id) {
    check(
      await db()
        .from("fc_checklist_stages")
        .update({ name: input.name.trim() })
        .eq("organization_id", ctx.orgId)
        .eq("id", input.id),
    );
  } else {
    const { count } = await db()
      .from("fc_checklist_stages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", ctx.orgId);
    check(
      await db()
        .from("fc_checklist_stages")
        .insert({ organization_id: ctx.orgId, name: input.name.trim(), position: count ?? 0 }),
    );
  }
  return { ok: true };
}

export async function deleteChecklistStage(ctx: FcContext, id: string) {
  requireRole(ctx, ["admin"]);
  check(
    await db().from("fc_checklist_stages").delete().eq("organization_id", ctx.orgId).eq("id", id),
  );
  return { ok: true };
}

export async function reorderChecklistStages(ctx: FcContext, ids: string[]) {
  requireRole(ctx, ["admin"]);
  await reorder("fc_checklist_stages", ctx.orgId, ids);
  return { ok: true };
}

export async function saveChecklistItem(
  ctx: FcContext,
  input: { id?: string | undefined; stageId: string; label: string; required: boolean },
) {
  requireRole(ctx, ["admin"]);
  const { data: stage } = await db()
    .from("fc_checklist_stages")
    .select("id")
    .eq("organization_id", ctx.orgId)
    .eq("id", input.stageId)
    .maybeSingle();
  if (!stage) fail("Etapa não encontrada.");
  if (input.id) {
    check(
      await db()
        .from("fc_checklist_template_items")
        .update({ label: input.label.trim(), required: input.required, stage_id: input.stageId })
        .eq("organization_id", ctx.orgId)
        .eq("id", input.id),
    );
  } else {
    const { count } = await db()
      .from("fc_checklist_template_items")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", ctx.orgId)
      .eq("stage_id", input.stageId);
    check(
      await db()
        .from("fc_checklist_template_items")
        .insert({
          organization_id: ctx.orgId,
          stage_id: input.stageId,
          label: input.label.trim(),
          required: input.required,
          position: count ?? 0,
        }),
    );
  }
  return { ok: true };
}

export async function deleteChecklistItem(ctx: FcContext, id: string) {
  requireRole(ctx, ["admin"]);
  check(
    await db()
      .from("fc_checklist_template_items")
      .delete()
      .eq("organization_id", ctx.orgId)
      .eq("id", id),
  );
  return { ok: true };
}

export async function reorderChecklistItems(ctx: FcContext, stageId: string, ids: string[]) {
  requireRole(ctx, ["admin"]);
  await reorder("fc_checklist_template_items", ctx.orgId, ids, { stage_id: stageId });
  return { ok: true };
}

/* ============================== Serviços ============================== */

type ServiceRow = {
  id: string;
  organization_id: string;
  customer_id: string;
  service_type_id: string | null;
  service_type_name: string;
  service_items: ServiceItem[];
  maps_url: string | null;
  description: string | null;
  customer_phone: string | null;
  address: string;
  scheduled_start: string;
  scheduled_end: string;
  price: number | null;
  cleaner_id: string | null;
  status: StoredStatus;
  postponed_without_date: boolean;
  internal_notes: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  customer: { id: string; name: string; phone: string | null } | null;
  cleaner: { id: string; full_name: string; photo_path: string | null } | null;
};

const SERVICE_SELECT =
  "*, customer:fc_customers(id, name, phone), cleaner:fc_cleaners(id, full_name, photo_path)";

/** Remove o que o higienizador não deve ver (valor). As observações ele vê. */
function shapeService(ctx: FcContext, row: ServiceRow, now = Date.now()) {
  const base = { ...row, effective_status: effectiveStatus(row, now) };
  if (ctx.role === "cleaner") {
    const { price: _p, ...rest } = base;
    return { ...rest, price: null as number | null };
  }
  return base;
}

export type ServiceView = ReturnType<typeof shapeService> & {
  progress?: { done: number; total: number };
};

async function loadServiceForCtx(ctx: FcContext, serviceId: string): Promise<ServiceRow> {
  let q = db()
    .from("fc_services")
    .select(SERVICE_SELECT)
    .eq("organization_id", ctx.orgId)
    .eq("id", serviceId);
  if (ctx.role === "cleaner")
    q = q.eq("cleaner_id", ctx.cleanerId ?? "00000000-0000-0000-0000-000000000000");
  const { data } = await q.maybeSingle();
  if (!data) fail("Serviço não encontrado.");
  return data as ServiceRow;
}

export async function listServices(
  ctx: FcContext,
  filters: {
    from?: string | undefined;
    to?: string | undefined;
    status?: ServiceStatus | undefined;
    cleanerId?: string | undefined;
    serviceTypeId?: string | undefined;
    customerId?: string | undefined;
    search?: string | undefined;
  },
): Promise<ServiceView[]> {
  let q = db()
    .from("fc_services")
    .select(SERVICE_SELECT)
    .eq("organization_id", ctx.orgId)
    .order("scheduled_start", { ascending: true })
    .limit(2000);

  if (ctx.role === "cleaner")
    q = q.eq("cleaner_id", ctx.cleanerId ?? "00000000-0000-0000-0000-000000000000");
  else if (filters.cleanerId) q = q.eq("cleaner_id", filters.cleanerId);
  if (filters.from) q = q.gte("scheduled_start", filters.from);
  if (filters.to) q = q.lte("scheduled_start", filters.to);
  if (filters.customerId) q = q.eq("customer_id", filters.customerId);

  let rows = (check(await q) ?? []) as ServiceRow[];
  // Um atendimento pode ter vários serviços: o filtro olha todos os itens.
  const typeId = filters.serviceTypeId;
  if (typeId)
    rows = rows.filter(
      (r) =>
        r.service_type_id === typeId || (r.service_items ?? []).some((i) => i.type_id === typeId),
    );
  const now = Date.now();
  let shaped: ServiceView[] = rows.map((r) => shapeService(ctx, r, now));
  if (filters.status) shaped = shaped.filter((s) => s.effective_status === filters.status);
  if (filters.search?.trim()) {
    const s = filters.search.trim().toLowerCase();
    shaped = shaped.filter(
      (x) =>
        x.customer?.name.toLowerCase().includes(s) ||
        x.address.toLowerCase().includes(s) ||
        x.service_type_name.toLowerCase().includes(s),
    );
  }

  // Progresso do checklist de cada serviço.
  const ids = shaped.map((s) => s.id);
  if (ids.length) {
    const items = (check(
      await db()
        .from("fc_service_checklist_items")
        .select("service_id, done")
        .eq("organization_id", ctx.orgId)
        .in("service_id", ids),
    ) ?? []) as { service_id: string; done: boolean }[];
    const map = new Map<string, { done: number; total: number }>();
    for (const it of items) {
      const p = map.get(it.service_id) ?? { done: 0, total: 0 };
      p.total += 1;
      if (it.done) p.done += 1;
      map.set(it.service_id, p);
    }
    shaped = shaped.map((s) => ({ ...s, progress: map.get(s.id) ?? { done: 0, total: 0 } }));
  }

  const urls = await signPaths(shaped.map((s) => s.cleaner?.photo_path ?? ""));
  return shaped.map((s) => ({
    ...s,
    cleaner: s.cleaner
      ? {
          ...s.cleaner,
          photo_url: s.cleaner.photo_path ? (urls.get(s.cleaner.photo_path) ?? null) : null,
        }
      : null,
  })) as ServiceView[];
}

async function logEvent(
  ctx: FcContext,
  serviceId: string,
  eventType: string,
  opts: { from?: string | null; to?: string | null; details?: Record<string, unknown> } = {},
) {
  await db()
    .from("fc_service_events")
    .insert({
      organization_id: ctx.orgId,
      service_id: serviceId,
      event_type: eventType,
      from_value: opts.from ?? null,
      to_value: opts.to ?? null,
      details: opts.details ?? {},
      user_id: ctx.userId,
    });
}

/** Copia o checklist padrão VIGENTE para o serviço (cópia independente). */
async function snapshotChecklist(ctx: FcContext, serviceId: string) {
  await ensureDefaults(ctx.orgId);
  const stages = (check(
    await db()
      .from("fc_checklist_stages")
      .select("id, name, position")
      .eq("organization_id", ctx.orgId)
      .order("position"),
  ) ?? []) as { id: string; name: string; position: number }[];
  const items = (check(
    await db()
      .from("fc_checklist_template_items")
      .select("stage_id, label, required, position")
      .eq("organization_id", ctx.orgId)
      .order("position"),
  ) ?? []) as { stage_id: string; label: string; required: boolean; position: number }[];

  const rows = stages.flatMap((stage, stageIdx) =>
    items
      .filter((i) => i.stage_id === stage.id)
      .map((i, idx) => ({
        organization_id: ctx.orgId,
        service_id: serviceId,
        stage_name: stage.name,
        stage_position: stageIdx,
        label: i.label,
        required: i.required,
        position: idx,
      })),
  );
  if (rows.length) check(await db().from("fc_service_checklist_items").insert(rows));
}

export type ServiceInput = {
  customerId?: string | undefined;
  newCustomer?:
    { name: string; phone?: string | undefined; email?: string | undefined } | undefined;
  customerPhone?: string | null | undefined;
  address: string;
  mapsUrl?: string | null | undefined;
  serviceItems: { typeId: string; price?: number | null | undefined }[];
  description?: string | null | undefined;
  scheduledStart: string;
  scheduledEnd: string;
  price?: number | null | undefined;
  cleanerId?: string | null | undefined;
  internalNotes?: string | null | undefined;
};

/**
 * Monta os itens do atendimento com o nome de cada tipo e as colunas de
 * compatibilidade (primeiro tipo e nomes unidos por " + ").
 */
async function resolveServiceItems(ctx: FcContext, input: ServiceInput) {
  const wanted = input.serviceItems;
  if (!wanted.length) fail("Selecione ao menos um serviço.");
  const ids = [...new Set(wanted.map((i) => i.typeId))];
  const types = (check(
    await db()
      .from("fc_service_types")
      .select("id, name")
      .eq("organization_id", ctx.orgId)
      .in("id", ids),
  ) ?? []) as { id: string; name: string }[];
  const names = new Map(types.map((t) => [t.id, t.name]));
  const items: ServiceItem[] = ids.map((id) => {
    const name = names.get(id);
    if (!name) fail("Tipo de serviço inválido.");
    const price = wanted.find((w) => w.typeId === id)?.price;
    return { type_id: id, name, price: price ?? null };
  });
  const priced = items.filter((i) => i.price != null);
  const itemsTotal = priced.length ? priced.reduce((sum, i) => sum + (i.price ?? 0), 0) : null;
  return {
    service_items: items,
    service_type_id: items[0]!.type_id,
    service_type_name: items.map((i) => i.name).join(" + "),
    // Sem valor total informado, usa a soma dos valores de cada serviço.
    price: input.price ?? itemsTotal,
  };
}

async function assertActiveCleaner(ctx: FcContext, cleanerId: string) {
  const cleaner = await loadCleaner(ctx, cleanerId);
  if (cleaner.status !== "active") fail("O higienizador selecionado está inativo.");
}

export async function createService(ctx: FcContext, input: ServiceInput) {
  requireRole(ctx, ["admin", "manager"]);
  if (new Date(input.scheduledEnd) <= new Date(input.scheduledStart))
    fail("O horário final precisa ser depois do inicial.");

  const resolved = await resolveServiceItems(ctx, input);
  const mapsUrl = input.mapsUrl?.trim() || null;

  let customerId = input.customerId ?? null;
  if (!customerId) {
    if (!input.newCustomer) fail("Selecione ou cadastre um cliente.");
    const created = await createCustomer(ctx, {
      name: input.newCustomer.name,
      phone: input.newCustomer.phone ?? input.customerPhone ?? null,
      email: input.newCustomer.email ?? null,
      address: input.address,
      mapsUrl,
    });
    customerId = created.id;
  } else if (mapsUrl) {
    // Guarda o link no cliente para os próximos agendamentos, se ainda não tiver.
    check(
      await db()
        .from("fc_customers")
        .update({ maps_url: mapsUrl })
        .eq("organization_id", ctx.orgId)
        .eq("id", customerId)
        .is("maps_url", null),
    );
  }
  if (input.cleanerId) await assertActiveCleaner(ctx, input.cleanerId);

  const row = check(
    await db()
      .from("fc_services")
      .insert({
        organization_id: ctx.orgId,
        customer_id: customerId,
        ...resolved,
        maps_url: mapsUrl,
        description: input.description?.trim() || null,
        customer_phone: input.customerPhone?.trim() || null,
        address: input.address.trim(),
        scheduled_start: input.scheduledStart,
        scheduled_end: input.scheduledEnd,
        cleaner_id: input.cleanerId || null,
        internal_notes: input.internalNotes?.trim() || null,
        status: "not_started",
        created_by: ctx.userId,
      })
      .select("id")
      .single(),
  ) as { id: string };

  await snapshotChecklist(ctx, row.id);
  await logEvent(ctx, row.id, "created", { to: "not_started" });
  if (input.cleanerId) await notifyCleanerOfServiceSafe(row.id, "assigned");
  return row;
}

export async function updateService(ctx: FcContext, serviceId: string, input: ServiceInput) {
  requireRole(ctx, ["admin", "manager"]);
  const current = await loadServiceForCtx(ctx, serviceId);
  if (new Date(input.scheduledEnd) <= new Date(input.scheduledStart))
    fail("O horário final precisa ser depois do inicial.");
  if (!input.customerId) fail("Selecione o cliente.");
  if (input.cleanerId && input.cleanerId !== current.cleaner_id)
    await assertActiveCleaner(ctx, input.cleanerId);

  const patch: Record<string, unknown> = {
    customer_id: input.customerId,
    ...(await resolveServiceItems(ctx, input)),
    maps_url: input.mapsUrl?.trim() || null,
    description: input.description?.trim() || null,
    customer_phone: input.customerPhone?.trim() || null,
    address: input.address.trim(),
    scheduled_start: input.scheduledStart,
    scheduled_end: input.scheduledEnd,
    cleaner_id: input.cleanerId || null,
    internal_notes: input.internalNotes?.trim() || null,
  };
  const rescheduled =
    new Date(current.scheduled_start).getTime() !== new Date(input.scheduledStart).getTime() ||
    new Date(current.scheduled_end).getTime() !== new Date(input.scheduledEnd).getTime();
  if (rescheduled) patch["postponed_without_date"] = false;

  check(
    await db()
      .from("fc_services")
      .update(patch)
      .eq("organization_id", ctx.orgId)
      .eq("id", serviceId),
  );

  if (rescheduled) {
    await logEvent(ctx, serviceId, "rescheduled", {
      from: current.scheduled_start,
      to: input.scheduledStart,
      details: { from_end: current.scheduled_end, to_end: input.scheduledEnd },
    });
  }
  if ((current.cleaner_id ?? null) !== (input.cleanerId || null)) {
    await logEvent(ctx, serviceId, "cleaner_changed", {
      from: current.cleaner_id,
      to: input.cleanerId || null,
    });
  }
  await logEvent(ctx, serviceId, "updated");
  // Avisa o higienizador: serviço passou para ele ou mudou de horário.
  const cleanerChanged = (current.cleaner_id ?? null) !== (input.cleanerId || null);
  if (input.cleanerId && (cleanerChanged || rescheduled))
    await notifyCleanerOfServiceSafe(serviceId, cleanerChanged ? "assigned" : "rescheduled");
  return { ok: true };
}

export async function deleteService(ctx: FcContext, serviceId: string) {
  requireRole(ctx, ["admin"]);
  await loadServiceForCtx(ctx, serviceId);
  const photos = (check(
    await db()
      .from("fc_service_photos")
      .select("storage_path")
      .eq("organization_id", ctx.orgId)
      .eq("service_id", serviceId),
  ) ?? []) as { storage_path: string }[];
  check(
    await db().from("fc_services").delete().eq("organization_id", ctx.orgId).eq("id", serviceId),
  );
  if (photos.length)
    await db()
      .storage.from(BUCKET)
      .remove(photos.map((p) => p.storage_path));
  return { ok: true };
}

export async function changeServiceStatus(
  ctx: FcContext,
  serviceId: string,
  input: {
    to: StoredStatus;
    newStart?: string | undefined;
    newEnd?: string | undefined;
    reason?: string | undefined;
  },
) {
  const current = await loadServiceForCtx(ctx, serviceId);
  if (!canTransition(current.status, input.to, ctx.role)) {
    fail(`Não é possível mudar de "${current.status}" para "${input.to}".`);
  }

  const patch: Record<string, unknown> = { status: input.to };
  const nowIso = new Date().toISOString();

  if (input.to === "in_progress") {
    if (!current.started_at) patch["started_at"] = nowIso;
    patch["finished_at"] = null;
  }

  if (input.to === "finished") {
    const items = (check(
      await db()
        .from("fc_service_checklist_items")
        .select("required, done")
        .eq("organization_id", ctx.orgId)
        .eq("service_id", serviceId),
    ) ?? []) as { required: boolean; done: boolean }[];
    const missing = items.filter((i) => i.required && !i.done).length;
    if (missing > 0)
      fail(`Conclua as ${missing} tarefa(s) obrigatória(s) do checklist antes de finalizar.`);
    patch["finished_at"] = nowIso;
  }

  let rescheduled = false;
  if (input.to === "postponed") {
    if (input.newStart && input.newEnd) {
      if (new Date(input.newEnd) <= new Date(input.newStart))
        fail("O horário final precisa ser depois do inicial.");
      patch["scheduled_start"] = input.newStart;
      patch["scheduled_end"] = input.newEnd;
      patch["postponed_without_date"] = false;
      rescheduled = true;
    } else {
      patch["postponed_without_date"] = true;
    }
  } else {
    patch["postponed_without_date"] = false;
  }

  check(
    await db()
      .from("fc_services")
      .update(patch)
      .eq("organization_id", ctx.orgId)
      .eq("id", serviceId),
  );
  await logEvent(ctx, serviceId, "status_changed", {
    from: current.status,
    to: input.to,
    details: input.reason?.trim() ? { reason: input.reason.trim() } : {},
  });
  if (rescheduled) {
    await logEvent(ctx, serviceId, "rescheduled", {
      from: current.scheduled_start,
      to: input.newStart ?? null,
      details: {
        from_end: current.scheduled_end,
        to_end: input.newEnd ?? null,
        reason: "Adiamento",
      },
    });
  }
  return { ok: true };
}

export async function toggleChecklistItem(
  ctx: FcContext,
  serviceId: string,
  itemId: string,
  done: boolean,
) {
  const service = await loadServiceForCtx(ctx, serviceId);
  if (service.status === "finished")
    fail("O serviço já foi finalizado; o checklist está somente para consulta.");
  if (ctx.role === "cleaner" && service.status !== "in_progress")
    fail("Inicie o atendimento para marcar o checklist.");

  const { data: item } = await db()
    .from("fc_service_checklist_items")
    .select("id, label, done")
    .eq("organization_id", ctx.orgId)
    .eq("service_id", serviceId)
    .eq("id", itemId)
    .maybeSingle();
  if (!item) fail("Tarefa não encontrada.");
  if (item.done === done) return { ok: true };

  check(
    await db()
      .from("fc_service_checklist_items")
      .update({
        done,
        done_at: done ? new Date().toISOString() : null,
        done_by: done ? ctx.userId : null,
      })
      .eq("organization_id", ctx.orgId)
      .eq("id", itemId),
  );
  await logEvent(ctx, serviceId, "checklist_item", {
    to: done ? "done" : "undone",
    details: { item: item.label },
  });
  return { ok: true };
}

export async function addServicePhoto(
  ctx: FcContext,
  serviceId: string,
  path: string,
  kind: "before" | "after",
) {
  const service = await loadServiceForCtx(ctx, serviceId);
  if (!path.startsWith(`${ctx.orgId}/services/${serviceId}/`)) fail("Caminho de imagem inválido.");
  if (ctx.role === "cleaner" && service.status === "finished") fail("O serviço já foi finalizado.");
  await assertUploaded(path);
  check(
    await db().from("fc_service_photos").insert({
      organization_id: ctx.orgId,
      service_id: serviceId,
      kind,
      storage_path: path,
      uploaded_by: ctx.userId,
    }),
  );
  await logEvent(ctx, serviceId, "photo_added", { to: kind });
  return { ok: true };
}

export async function removeServicePhoto(ctx: FcContext, serviceId: string, photoId: string) {
  const service = await loadServiceForCtx(ctx, serviceId);
  const { data: photo } = await db()
    .from("fc_service_photos")
    .select("id, storage_path, kind, uploaded_by")
    .eq("organization_id", ctx.orgId)
    .eq("service_id", serviceId)
    .eq("id", photoId)
    .maybeSingle();
  if (!photo) fail("Foto não encontrada.");
  if (
    ctx.role === "cleaner" &&
    (photo.uploaded_by !== ctx.userId || service.status === "finished")
  ) {
    fail("Você só pode remover fotos que enviou, antes de finalizar o serviço.");
  }
  check(
    await db()
      .from("fc_service_photos")
      .delete()
      .eq("organization_id", ctx.orgId)
      .eq("id", photoId),
  );
  await db().storage.from(BUCKET).remove([photo.storage_path]);
  await logEvent(ctx, serviceId, "photo_removed", { from: photo.kind });
  return { ok: true };
}

export async function addServiceNote(ctx: FcContext, serviceId: string, body: string) {
  await loadServiceForCtx(ctx, serviceId);
  check(
    await db().from("fc_service_notes").insert({
      organization_id: ctx.orgId,
      service_id: serviceId,
      author_id: ctx.userId,
      author_role: ctx.role,
      body: body.trim(),
    }),
  );
  await logEvent(ctx, serviceId, "note_added");
  return { ok: true };
}

async function namesFor(userIds: (string | null)[]) {
  const ids = Array.from(new Set(userIds.filter(Boolean))) as string[];
  if (!ids.length) return new Map<string, string>();
  const { data } = await db().from("profiles").select("id, full_name, email").in("id", ids);
  return new Map(
    ((data ?? []) as { id: string; full_name: string | null; email: string | null }[]).map((p) => [
      p.id,
      p.full_name || p.email || "Usuário",
    ]),
  );
}

export async function getServiceDetail(ctx: FcContext, serviceId: string) {
  const row = await loadServiceForCtx(ctx, serviceId);
  const [photosRes, itemsRes, notesRes, eventsRes, customerRes] = await Promise.all([
    db()
      .from("fc_service_photos")
      .select("*")
      .eq("organization_id", ctx.orgId)
      .eq("service_id", serviceId)
      .order("created_at"),
    db()
      .from("fc_service_checklist_items")
      .select("*")
      .eq("organization_id", ctx.orgId)
      .eq("service_id", serviceId)
      .order("stage_position")
      .order("position"),
    db()
      .from("fc_service_notes")
      .select("*")
      .eq("organization_id", ctx.orgId)
      .eq("service_id", serviceId)
      .order("created_at"),
    db()
      .from("fc_service_events")
      .select("*")
      .eq("organization_id", ctx.orgId)
      .eq("service_id", serviceId)
      .order("created_at", { ascending: false }),
    db()
      .from("fc_customers")
      .select("id, name, phone, email, address")
      .eq("organization_id", ctx.orgId)
      .eq("id", row.customer_id)
      .maybeSingle(),
  ]);

  const photos = (check(photosRes) ?? []) as {
    id: string;
    kind: "before" | "after";
    storage_path: string;
    uploaded_by: string | null;
    created_at: string;
  }[];
  const items = (check(itemsRes) ?? []) as {
    id: string;
    stage_name: string;
    stage_position: number;
    label: string;
    required: boolean;
    position: number;
    done: boolean;
    done_at: string | null;
    done_by: string | null;
  }[];
  const notes = (check(notesRes) ?? []) as {
    id: string;
    author_id: string | null;
    author_role: FcRole;
    body: string;
    created_at: string;
  }[];
  const events = (check(eventsRes) ?? []) as {
    id: string;
    event_type: string;
    from_value: string | null;
    to_value: string | null;
    details: Record<string, string | null>;
    user_id: string | null;
    created_at: string;
  }[];

  // Nomes de higienizadores citados em trocas de responsável.
  const cleanerIds = events
    .filter((e) => e.event_type === "cleaner_changed")
    .flatMap((e) => [e.from_value, e.to_value])
    .filter(Boolean) as string[];
  const cleanerNames = new Map<string, string>();
  if (cleanerIds.length && ctx.role !== "cleaner") {
    const { data } = await db()
      .from("fc_cleaners")
      .select("id, full_name")
      .eq("organization_id", ctx.orgId)
      .in("id", cleanerIds);
    for (const c of (data ?? []) as { id: string; full_name: string }[])
      cleanerNames.set(c.id, c.full_name);
  }

  const [urls, names] = await Promise.all([
    signPaths([...photos.map((p) => p.storage_path), row.cleaner?.photo_path ?? ""]),
    namesFor([
      ...items.map((i) => i.done_by),
      ...notes.map((n) => n.author_id),
      ...events.map((e) => e.user_id),
    ]),
  ]);

  const service = shapeService(ctx, row);
  return {
    viewerRole: ctx.role,
    viewerUserId: ctx.userId,
    service: {
      ...service,
      cleaner: service.cleaner
        ? {
            ...service.cleaner,
            photo_url: service.cleaner.photo_path
              ? (urls.get(service.cleaner.photo_path) ?? null)
              : null,
          }
        : null,
    },
    customer: (customerRes.data ?? null) as {
      id: string;
      name: string;
      phone: string | null;
      email: string | null;
      address: string | null;
    } | null,
    photos: photos.map((p) => ({
      ...p,
      url: urls.get(p.storage_path) ?? null,
      mine: p.uploaded_by === ctx.userId,
    })),
    checklist: items.map((i) => ({
      ...i,
      done_by_name: i.done_by ? (names.get(i.done_by) ?? null) : null,
    })),
    notes: notes.map((n) => ({
      ...n,
      author_name: n.author_id ? (names.get(n.author_id) ?? null) : null,
    })),
    // O histórico (com nomes da equipe) é exclusivo de administrador e gestor.
    events: (ctx.role === "cleaner" ? [] : events).map((e) => ({
      ...e,
      user_name: e.user_id ? (names.get(e.user_id) ?? null) : null,
      from_label:
        e.event_type === "cleaner_changed" && e.from_value
          ? (cleanerNames.get(e.from_value) ?? "—")
          : null,
      to_label:
        e.event_type === "cleaner_changed" && e.to_value
          ? (cleanerNames.get(e.to_value) ?? "—")
          : null,
    })),
  };
}

/* ============================== Painéis ============================== */

export async function getDashboard(ctx: FcContext, tzOffsetMinutes: number) {
  requireRole(ctx, ["admin", "manager"]);
  const services = await listServices(ctx, {});
  const now = Date.now();
  // Dia "hoje" no fuso do navegador do usuário.
  const local = new Date(now - tzOffsetMinutes * 60000);
  const startUtc =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) +
    tzOffsetMinutes * 60000;
  const endUtc = startUtc + 86400000;
  const monthStart =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) + tzOffsetMinutes * 60000;

  const today = services.filter((s) => {
    const t = new Date(s.scheduled_start).getTime();
    return t >= startUtc && t < endUtc;
  });
  const by = (st: ServiceStatus) => services.filter((s) => s.effective_status === st);
  const finishedThisMonth = services.filter(
    (s) =>
      s.status === "finished" && s.finished_at && new Date(s.finished_at).getTime() >= monthStart,
  );

  const { count: cleanerCount } = await db()
    .from("fc_cleaners")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ctx.orgId)
    .eq("status", "active");

  return {
    role: ctx.role,
    counts: {
      today: today.length,
      not_started: by("not_started").length,
      in_progress: by("in_progress").length,
      postponed: by("postponed").length,
      overdue: by("overdue").length,
      finished_month: finishedThisMonth.length,
      cleaners: cleanerCount ?? 0,
    },
    revenue_month:
      ctx.role === "admin"
        ? finishedThisMonth.reduce((sum, s) => sum + Number(s.price ?? 0), 0)
        : null,
    today,
    overdue: by("overdue").slice(0, 10),
    upcoming: services
      .filter((s) => new Date(s.scheduled_start).getTime() >= now && s.status !== "finished")
      .slice(0, 8),
  };
}

export async function getCleanerHome(ctx: FcContext) {
  if (ctx.role !== "cleaner") fail("Área exclusiva do higienizador.");
  const cleaner = await loadCleaner(ctx, ctx.cleanerId!);
  const services = await listServices(ctx, {});
  const now = Date.now();
  const urls = await signPaths([cleaner.photo_path ?? ""]);
  const open = services.filter((s) => s.status !== "finished");
  return {
    cleaner: {
      id: cleaner.id,
      full_name: cleaner.full_name,
      photo_url: cleaner.photo_path ? (urls.get(cleaner.photo_path) ?? null) : null,
    },
    next:
      open
        .filter((s) => s.status !== "in_progress" && new Date(s.scheduled_end).getTime() >= now)
        .sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start))[0] ?? null,
    // "Hoje" é calculado no aparelho, no fuso do higienizador.
    services,
  };
}

/* ============================== Equipe ============================== */

export async function listTeam(ctx: FcContext) {
  requireRole(ctx, ["admin"]);
  const members = (check(
    await db()
      .from("fc_members")
      .select("id, user_id, role, status, created_at")
      .eq("organization_id", ctx.orgId)
      .order("created_at"),
  ) ?? []) as { id: string; user_id: string; role: FcRole; status: string; created_at: string }[];
  const { data: profiles } = await db()
    .from("profiles")
    .select("id, full_name, email")
    .in("id", members.map((m) => m.user_id).concat(["00000000-0000-0000-0000-000000000000"]));
  const map = new Map(
    ((profiles ?? []) as { id: string; full_name: string | null; email: string | null }[]).map(
      (p) => [p.id, p],
    ),
  );
  return members
    .filter((m) => m.role !== "cleaner")
    .map((m) => ({
      ...m,
      name: map.get(m.user_id)?.full_name ?? null,
      email: map.get(m.user_id)?.email ?? null,
      isMe: m.user_id === ctx.userId,
    }));
}

export async function addTeamMember(
  ctx: FcContext,
  input: {
    email: string;
    fullName: string;
    role: "admin" | "manager";
    password?: string | undefined;
  },
) {
  requireRole(ctx, ["admin"]);
  const email = input.email.trim().toLowerCase();
  let userId = await findUserIdByEmail(email);
  if (!userId) {
    if (!input.password || input.password.length < 8)
      fail("Conta inexistente: defina uma senha inicial de pelo menos 8 caracteres.");
    const { data, error } = await db().auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName },
    });
    if (error || !data?.user) fail(error?.message ?? "Não foi possível criar a conta.");
    userId = data.user.id as string;
  }
  // Pode já ser membro de outras empresas (ex.: suporte da Veazzy): tudo bem.
  check(
    await db().from("fc_members").upsert(
      {
        organization_id: ctx.orgId,
        user_id: userId,
        role: input.role,
        status: "active",
        created_by: ctx.userId,
      },
      { onConflict: "organization_id,user_id" },
    ),
  );
  return { ok: true };
}

export async function updateTeamMember(
  ctx: FcContext,
  memberId: string,
  input: { role: "admin" | "manager"; status: "active" | "inactive" },
) {
  requireRole(ctx, ["admin"]);
  const { data: member } = await db()
    .from("fc_members")
    .select("user_id, role")
    .eq("organization_id", ctx.orgId)
    .eq("id", memberId)
    .maybeSingle();
  if (!member || member.role === "cleaner") fail("Membro não encontrado.");
  if (member.user_id === ctx.userId) fail("Você não pode alterar o seu próprio acesso.");
  check(
    await db().from("fc_members").update(input).eq("organization_id", ctx.orgId).eq("id", memberId),
  );
  return { ok: true };
}
