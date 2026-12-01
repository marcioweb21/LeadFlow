/**
 * FlowClean — server functions.
 *
 * Toda função passa por `requireFlowClean`, que autentica o usuário e resolve
 * o contexto (organização, papel e higienizador vinculado) NO SERVIDOR. As
 * regras de papel e de escopo ficam em `flowclean/flowclean.server.ts`;
 * esconder botões na tela é só conveniência.
 */
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { FcContext } from "@/lib/flowclean/flowclean.server";
import { isGoogleMapsLink, isValidCpf } from "@/lib/flowclean/shared";

const server = () => import("@/lib/flowclean/flowclean.server");

const requireFlowClean = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { resolveFcContext } = await server();
    const fc = await resolveFcContext(context.userId);
    if (!fc) throw new Error("Você não tem acesso ao FlowClean.");
    if (fc.pendingActivation) throw new Error("FlowClean ainda não foi ativado para esta empresa.");
    return next({ context: { fc } });
  });

const origin = () => new URL(getRequest().url).origin;
const uuid = z.string().uuid();
const optText = (max: number) => z.string().trim().max(max).optional().nullable();
const mapsLink = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => !v || isGoogleMapsLink(v), "Cole um link do Google Maps")
  .optional()
  .nullable();
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Data inválida");
const STORED = z.enum(["not_started", "in_progress", "postponed", "finished"]);
const ANY_STATUS = z.enum(["not_started", "in_progress", "postponed", "finished", "overdue"]);

/* ---------------- Produtos e contexto ---------------- */

/** Produtos que o usuário pode abrir (tela de seleção de sistema). */
export const getMyProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { listUserProducts } = await server();
    return listUserProducts(context.userId);
  });

/** Contexto do FlowClean para o usuário logado (null = sem acesso). */
export const getFcSession = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { resolveFcContext, getSessionInfo } = await server();
    const fc: FcContext | null = await resolveFcContext(context.userId);
    if (!fc) return null;
    return {
      role: fc.role,
      pendingActivation: fc.pendingActivation,
      ...(await getSessionInfo(fc)),
    };
  });

/** Empresas do FlowClean do usuário (troca de organização). */
export const fcListMyOrganizations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => (await server()).listFcOrganizations(context.userId));

export const fcSwitchOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ orgId: uuid }).parse(input))
  .handler(async ({ data, context }) =>
    (await server()).switchFcOrganization(context.userId, data.orgId),
  );

export const activateFc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { resolveFcContext, activateFlowClean } = await server();
    const fc = await resolveFcContext(context.userId);
    if (!fc) throw new Error("Apenas administradores do workspace podem ativar o FlowClean.");
    await activateFlowClean(fc);
    return { ok: true };
  });

/* ---------------- Painéis ---------------- */

export const fcDashboard = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z.object({ tzOffset: z.number().int().min(-840).max(840) }).parse(input),
  )
  .handler(async ({ data, context }) => (await server()).getDashboard(context.fc, data.tzOffset));

export const fcCleanerHome = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .handler(async ({ context }) => (await server()).getCleanerHome(context.fc));

/* ---------------- Higienizadores ---------------- */

const cleanerFields = {
  fullName: z.string().trim().min(2, "Informe o nome completo").max(120),
  phone: optText(30),
  email: z
    .string()
    .trim()
    .email("E-mail inválido")
    .max(160)
    .optional()
    .nullable()
    .or(z.literal("")),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  address: optText(300),
  notes: optText(2000),
  cpf: z
    .string()
    .trim()
    .refine((v) => !v || isValidCpf(v), "CPF inválido")
    .optional()
    .nullable(),
  mei: optText(30),
  serviceRegion: optText(200),
  status: z.enum(["active", "inactive"]),
};

export const fcListCleaners = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z.object({ includeInactive: z.boolean().default(true) }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) => (await server()).listCleaners(context.fc, data));

export const fcCreateCleaner = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        ...cleanerFields,
        access: z.enum(["none", "password"]),
        password: z
          .string()
          .min(8, "A senha precisa ter pelo menos 8 caracteres")
          .max(72)
          .optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => (await server()).createCleaner(context.fc, data));

export const fcUpdateCleaner = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid, ...cleanerFields }).parse(input))
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    return (await server()).updateCleaner(context.fc, id, rest);
  });

export const fcDeleteCleaner = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid, confirm: z.literal(true) }).parse(input))
  .handler(async ({ data, context }) => (await server()).deleteCleaner(context.fc, data.id));

export const fcSetCleanerStatus = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z.object({ id: uuid, status: z.enum(["active", "inactive"]) }).parse(input),
  )
  .handler(async ({ data, context }) =>
    (await server()).setCleanerStatus(context.fc, data.id, data.status),
  );

export const fcGrantCleanerAccess = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        id: uuid,
        email: z.string().trim().email("E-mail inválido"),
        password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(72),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) =>
    (await server()).grantCleanerAccess(context.fc, data.id, {
      email: data.email,
      password: data.password,
    }),
  );

/* ---------------- Avisos (Web Push) ---------------- */

/** Registra este aparelho para receber os avisos dos serviços (qualquer papel do FlowClean). */
export const fcSavePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        endpoint: z.string().url().max(2000),
        p256dh: z.string().min(10).max(500),
        auth: z.string().min(4).max(500),
        deviceLabel: z.string().max(120).optional(),
        userAgent: z.string().max(400).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        user_id: context.fc.userId,
        organization_id: context.fc.orgId,
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        device_label: data.deviceLabel ?? null,
        user_agent: data.userAgent ?? null,
        failure_count: 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------- Convite de higienizador por link ---------------- */

/** Gera o link da ficha de cadastro (opcionalmente ligado a um cadastro já existente). */
export const fcCreateCleanerInvite = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z.object({ label: optText(120), cleanerId: uuid.optional().nullable() }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) =>
    (await server()).createCleanerInvite(context.fc, data, origin()),
  );

export const fcListCleanerInvites = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .handler(async ({ context }) => (await server()).listCleanerInvites(context.fc));

export const fcRevokeCleanerInvite = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => (await server()).revokeCleanerInvite(context.fc, data.id));

/* Públicas (sem login): a pessoa convidada ainda não tem conta. O token do link é a prova. */
const inviteToken = z.string().regex(/^[0-9a-f]{64}$/, "Convite inválido");

export const checkCleanerInviteFn = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ token: inviteToken }).parse(input))
  .handler(async ({ data }) => (await server()).checkCleanerInvite(data.token));

export const registerCleanerFromInviteFn = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        token: inviteToken,
        fullName: z.string().trim().min(2, "Informe o nome completo").max(120),
        email: z.string().trim().email("E-mail inválido").max(160),
        password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(72),
        phone: optText(30),
        cpf: z.string().trim().min(1, "Informe o CPF").refine(isValidCpf, "CPF inválido"),
        mei: optText(30),
        serviceRegion: z.string().trim().min(2, "Informe a região em que você atende").max(200),
        birthDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .nullable()
          .or(z.literal("")),
        address: optText(300),
      })
      .parse(input),
  )
  .handler(async ({ data }) => (await server()).registerCleanerFromInvite(data));

export const fcCleanerProfile = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => (await server()).getCleanerProfile(context.fc, data.id));

export const fcSetCleanerPhoto = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid, path: z.string().min(10).max(300) }).parse(input))
  .handler(async ({ data, context }) =>
    (await server()).setCleanerPhoto(context.fc, data.id, data.path),
  );

/* ---------------- Clientes ---------------- */

const customerFields = {
  name: z.string().trim().min(2, "Informe o nome").max(160),
  phone: optText(30),
  email: z
    .string()
    .trim()
    .email("E-mail inválido")
    .max(160)
    .optional()
    .nullable()
    .or(z.literal("")),
  address: optText(400),
  notes: optText(2000),
  mapsUrl: mapsLink,
};

export const fcListCustomers = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z.object({ search: z.string().max(100).optional() }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) => (await server()).listCustomers(context.fc, data.search));

export const fcSaveCustomer = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid.optional(), ...customerFields }).parse(input))
  .handler(async ({ data, context }) => {
    const s = await server();
    const { id, ...rest } = data;
    if (id) return s.updateCustomer(context.fc, id, rest);
    return s.createCustomer(context.fc, rest);
  });

export const fcDeleteCustomer = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => (await server()).deleteCustomer(context.fc, data.id));

/* ---------------- Serviços ---------------- */

const serviceFields = z.object({
  customerId: uuid.optional(),
  newCustomer: z
    .object({
      name: z.string().trim().min(2, "Informe o nome do cliente").max(160),
      phone: z.string().trim().max(30).optional(),
      email: z.string().trim().email().max(160).optional(),
    })
    .optional(),
  customerPhone: optText(30),
  address: z.string().trim().min(5, "Informe o endereço completo").max(400),
  mapsUrl: mapsLink,
  serviceItems: z
    .array(
      z.object({
        typeId: uuid,
        price: z.number().min(0).max(1_000_000).optional().nullable(),
      }),
    )
    .min(1, "Selecione ao menos um serviço")
    .max(10),
  description: optText(2000),
  scheduledStart: isoDate,
  scheduledEnd: isoDate,
  price: z.number().min(0).max(1_000_000).optional().nullable(),
  cleanerId: uuid.optional().nullable(),
  internalNotes: optText(4000),
});

export const fcListServices = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        from: isoDate.optional(),
        to: isoDate.optional(),
        status: ANY_STATUS.optional(),
        cleanerId: uuid.optional(),
        serviceTypeId: uuid.optional(),
        customerId: uuid.optional(),
        search: z.string().max(100).optional(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => (await server()).listServices(context.fc, data));

export const fcCreateService = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => serviceFields.parse(input))
  .handler(async ({ data, context }) => (await server()).createService(context.fc, data));

export const fcUpdateService = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => serviceFields.extend({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    return (await server()).updateService(context.fc, id, rest);
  });

export const fcDeleteService = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => (await server()).deleteService(context.fc, data.id));

export const fcServiceDetail = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => (await server()).getServiceDetail(context.fc, data.id));

export const fcChangeStatus = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        id: uuid,
        to: STORED,
        newStart: isoDate.optional(),
        newEnd: isoDate.optional(),
        reason: z.string().max(500).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    return (await server()).changeServiceStatus(context.fc, id, rest);
  });

export const fcToggleChecklist = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z.object({ serviceId: uuid, itemId: uuid, done: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) =>
    (await server()).toggleChecklistItem(context.fc, data.serviceId, data.itemId, data.done),
  );

export const fcCreateUpload = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        target: z.enum(["service", "cleaner"]),
        targetId: uuid,
        contentType: z.string().max(60),
        size: z.number().int().positive(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => (await server()).createUploadSlot(context.fc, data));

export const fcAddPhoto = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        serviceId: uuid,
        path: z.string().min(10).max(300),
        kind: z.enum(["before", "after"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) =>
    (await server()).addServicePhoto(context.fc, data.serviceId, data.path, data.kind),
  );

export const fcRemovePhoto = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ serviceId: uuid, photoId: uuid }).parse(input))
  .handler(async ({ data, context }) =>
    (await server()).removeServicePhoto(context.fc, data.serviceId, data.photoId),
  );

export const fcAddNote = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({ serviceId: uuid, body: z.string().trim().min(1, "Escreva a observação").max(4000) })
      .parse(input),
  )
  .handler(async ({ data, context }) =>
    (await server()).addServiceNote(context.fc, data.serviceId, data.body),
  );

/* ---------------- Configurações ---------------- */

export const fcListServiceTypes = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z.object({ includeInactive: z.boolean().default(false) }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) =>
    (await server()).listServiceTypes(context.fc, data.includeInactive),
  );

export const fcSaveServiceType = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({ id: uuid.optional(), name: z.string().trim().min(2).max(80), active: z.boolean() })
      .parse(input),
  )
  .handler(async ({ data, context }) => (await server()).saveServiceType(context.fc, data));

export const fcDeleteServiceType = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => (await server()).deleteServiceType(context.fc, data.id));

export const fcReorderServiceTypes = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ ids: z.array(uuid).max(200) }).parse(input))
  .handler(async ({ data, context }) => (await server()).reorderServiceTypes(context.fc, data.ids));

export const fcChecklistTemplate = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .handler(async ({ context }) => (await server()).getChecklistTemplate(context.fc));

export const fcSaveChecklistStage = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z.object({ id: uuid.optional(), name: z.string().trim().min(2).max(80) }).parse(input),
  )
  .handler(async ({ data, context }) => (await server()).saveChecklistStage(context.fc, data));

export const fcDeleteChecklistStage = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => (await server()).deleteChecklistStage(context.fc, data.id));

export const fcReorderChecklistStages = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ ids: z.array(uuid).max(100) }).parse(input))
  .handler(async ({ data, context }) =>
    (await server()).reorderChecklistStages(context.fc, data.ids),
  );

export const fcSaveChecklistItem = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        id: uuid.optional(),
        stageId: uuid,
        label: z.string().trim().min(2).max(200),
        required: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => (await server()).saveChecklistItem(context.fc, data));

export const fcDeleteChecklistItem = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ id: uuid }).parse(input))
  .handler(async ({ data, context }) => (await server()).deleteChecklistItem(context.fc, data.id));

export const fcReorderChecklistItems = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) => z.object({ stageId: uuid, ids: z.array(uuid).max(200) }).parse(input))
  .handler(async ({ data, context }) =>
    (await server()).reorderChecklistItems(context.fc, data.stageId, data.ids),
  );

export const fcListTeam = createServerFn({ method: "GET" })
  .middleware([requireFlowClean])
  .handler(async ({ context }) => (await server()).listTeam(context.fc));

export const fcAddTeamMember = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        email: z.string().trim().email("E-mail inválido"),
        fullName: z.string().trim().min(2).max(120),
        role: z.enum(["admin", "manager"]),
        password: z.string().min(8).max(72).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => (await server()).addTeamMember(context.fc, data));

export const fcUpdateTeamMember = createServerFn({ method: "POST" })
  .middleware([requireFlowClean])
  .inputValidator((input) =>
    z
      .object({
        id: uuid,
        role: z.enum(["admin", "manager"]),
        status: z.enum(["active", "inactive"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) =>
    (await server()).updateTeamMember(context.fc, data.id, {
      role: data.role,
      status: data.status,
    }),
  );
