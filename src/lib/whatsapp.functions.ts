import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { orgIdOf, isAdmin } from "@/lib/whatsapp/org";
import { normalizePhone } from "@/lib/whatsapp/phone";

/* ---------------- Conexão ---------------- */

export const getWhatsappConnection = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { loadConnectionState } = await import("@/lib/whatsapp/api.server");
    return loadConnectionState(orgId);
  });

export const connectWhatsapp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        provider: z.enum(["z-api", "wame"]).default("wame"),
        instanceId: z.string().min(5),
        token: z.string().min(1),
        clientToken: z.string().optional(),
        baseUrl: z.string().url().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error("Apenas administradores podem conectar o WhatsApp");
    const origin = new URL(getRequest().url).origin;
    const { createConnection } = await import("@/lib/whatsapp/api.server");
    return createConnection(orgId, context.userId, data, origin);
  });

export const getWhatsappQr = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { fetchQr } = await import("@/lib/whatsapp/api.server");
    return fetchQr(orgId);
  });

export const disconnectWhatsapp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error("Apenas administradores podem desconectar");
    const { disconnect } = await import("@/lib/whatsapp/api.server");
    return disconnect(orgId);
  });

export const updateWhatsappSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ followUpHours: z.number().min(1).max(720) }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("whatsapp_connections")
      .update({ follow_up_hours: data.followUpHours })
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------- Conversas ---------------- */

export const listConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ filter: z.string().default("todas"), search: z.string().optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { fetchConversations } = await import("@/lib/whatsapp/api.server");
    return fetchConversations(orgId, context.userId, data.filter, data.search ?? "");
  });

export const getConversation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { fetchConversation } = await import("@/lib/whatsapp/api.server");
    return fetchConversation(orgId, data.id);
  });

export const markConversationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await context.supabase.from("whatsapp_conversations").update({ unread_count: 0 }).eq("id", data.id).eq("organization_id", orgId);
    const { markReadOnProvider } = await import("@/lib/whatsapp/api.server");
    await markReadOnProvider(orgId, data.id);
    return { ok: true };
  });

export const assignConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), userId: z.string().uuid().nullable() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("whatsapp_conversations")
      .update({ assigned_to: data.userId })
      .eq("id", data.id)
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setConversationStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), status: z.string() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("whatsapp_conversations")
      .update({ status: data.status, closed_at: data.status === "encerrada" ? new Date().toISOString() : null })
      .eq("id", data.id)
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const linkConversationLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ conversationId: z.string().uuid(), leadId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { linkLead } = await import("@/lib/whatsapp/api.server");
    return linkLead(orgId, data.conversationId, data.leadId);
  });

export const createLeadFromConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ conversationId: z.string().uuid(), name: z.string().min(2), company: z.string().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { createLeadForConversation } = await import("@/lib/whatsapp/api.server");
    return createLeadForConversation(orgId, context.userId, data.conversationId, data.name, data.company ?? null);
  });

export const startConversationForLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ leadId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { startForLead } = await import("@/lib/whatsapp/api.server");
    return startForLead(orgId, context.userId, data.leadId);
  });

export const sendWhatsappMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        conversationId: z.string().uuid(),
        text: z.string().max(4000).optional(),
        media: z
          .object({
            kind: z.enum(["image", "video", "audio", "document"]),
            fileName: z.string(),
            mimeType: z.string(),
            base64: z.string(),
          })
          .optional(),
      })
      .refine((v) => Boolean(v.text?.trim()) || Boolean(v.media), { message: "Mensagem vazia" })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { sendMessageFlow } = await import("@/lib/whatsapp/api.server");
    return sendMessageFlow(orgId, context.userId, data);
  });

export const syncWhatsappMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { syncMessages } = await import("@/lib/whatsapp/api.server");
    return syncMessages(orgId);
  });

/* ---------------- Respostas rápidas ---------------- */

export const listQuickReplies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("whatsapp_quick_replies")
      .select("id, shortcut, title, category, content")
      .eq("organization_id", orgId)
      .order("shortcut");
    return data ?? [];
  });

export const saveQuickReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        shortcut: z.string().min(2),
        title: z.string().min(2),
        category: z.string().optional(),
        content: z.string().min(2),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const row = {
      organization_id: orgId,
      shortcut: data.shortcut.startsWith("/") ? data.shortcut : `/${data.shortcut}`,
      title: data.title,
      category: data.category ?? null,
      content: data.content,
    };
    const query = data.id
      ? context.supabase.from("whatsapp_quick_replies").update(row).eq("id", data.id).eq("organization_id", orgId)
      : context.supabase.from("whatsapp_quick_replies").insert(row);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteQuickReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await context.supabase.from("whatsapp_quick_replies").delete().eq("id", data.id).eq("organization_id", orgId);
    return { ok: true };
  });

/* ---------------- Logs e métricas ---------------- */

export const listWhatsappLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("whatsapp_events")
      .select("id, event_type, status, message, created_at")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });

export const getWhatsappMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ days: z.number().default(30) }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { metrics } = await import("@/lib/whatsapp/api.server");
    return metrics(orgId, data.days);
  });

export const searchLeadsForLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ term: z.string().default("") }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const term = data.term.trim();
    const digits = normalizePhone(term);
    let query = context.supabase
      .from("leads")
      .select("id, name, company, whatsapp")
      .eq("organization_id", orgId)
      .limit(20);
    if (term) {
      query = query.or(
        `name.ilike.%${term}%,company.ilike.%${term}%,whatsapp.ilike.%${digits ?? term}%`,
      );
    }
    const { data: leads } = await query;
    return leads ?? [];
  });

export const deleteConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { deleteConversation: remove } = await import("@/lib/whatsapp/api.server");
    return remove(orgId, data.id);
  });
