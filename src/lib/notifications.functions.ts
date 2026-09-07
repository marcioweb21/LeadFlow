/**
 * API de notificações usada pelo frontend (sino, preferências e dispositivos).
 * Tudo passa pela sessão autenticada — o backend nunca confia no cliente para
 * decidir destinatários.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { NOTIFICATION_TYPES } from "@/lib/notifications/catalog";

type Supa = { from: (table: string) => any };

async function orgIdOf(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  const orgId = data?.organization_id as string | undefined;
  if (!orgId) throw new Error("Workspace não encontrado");
  return orgId;
}

/* ------------------------------ Sino / lista ------------------------------ */

export const listNotificationFeed = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        filter: z.enum(["all", "unread", "leads", "tasks", "meetings", "system"]).default("all"),
        limit: z.number().min(1).max(100).default(30),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };

    let query = supabase
      .from("notifications")
      .select("id, type, category, title, body, priority, entity_type, entity_id, lead_id, action_url, action_label, grouped_count, read_at, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(data.limit);

    if (data.filter === "unread") query = query.is("read_at", null);
    else if (data.filter !== "all") query = query.eq("category", data.filter === "system" ? "system" : data.filter);

    const [{ data: rows, error }, { count }] = await Promise.all([
      query,
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null),
    ]);
    if (error) throw new Error(error.message);

    return { items: rows ?? [], unread: count ?? 0 };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ------------------------------ Dispositivos ------------------------------ */

export const getPushPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  return { publicKey: process.env["VAPID_PUBLIC_KEY"] ?? null };
});

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_id: userId,
        organization_id: orgId,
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

export const listPushDevices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const { data } = await supabase
      .from("push_subscriptions")
      .select("id, device_label, user_agent, last_sent_at, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    return data ?? [];
  });

export const removePushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const { error } = await supabase.from("push_subscriptions").delete().eq("id", data.id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ------------------------------ Preferências ------------------------------ */

const settingsSchema = z.object({
  in_app_enabled: z.boolean().optional(),
  push_enabled: z.boolean().optional(),
  quiet_start: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  quiet_end: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  allow_critical_outside_hours: z.boolean().optional(),
  grouping_enabled: z.boolean().optional(),
  timezone: z.string().max(60).optional(),
});

export const getNotificationSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const [{ data: settings }, { data: prefs }] = await Promise.all([
      supabase.from("notification_settings").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("notification_preferences").select("notification_type, enabled, in_app_enabled, push_enabled").eq("user_id", userId),
    ]);

    const prefMap = new Map(((prefs ?? []) as any[]).map((p) => [p.notification_type, p]));
    return {
      settings: settings ?? null,
      preferences: NOTIFICATION_TYPES.map((t) => {
        const found = prefMap.get(t.key);
        return {
          type: t.key,
          enabled: found?.enabled ?? true,
          inApp: found?.in_app_enabled ?? true,
          push: found?.push_enabled ?? true,
        };
      }),
    };
  });

export const updateNotificationSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => settingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase
      .from("notification_settings")
      .upsert({ user_id: userId, organization_id: orgId, ...data, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateNotificationPreference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        type: z.string().min(2).max(60),
        enabled: z.boolean().optional(),
        inApp: z.boolean().optional(),
        push: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const patch: Record<string, unknown> = {
      user_id: userId,
      organization_id: orgId,
      notification_type: data.type,
      updated_at: new Date().toISOString(),
    };
    if (data.enabled !== undefined) patch["enabled"] = data.enabled;
    if (data.inApp !== undefined) patch["in_app_enabled"] = data.inApp;
    if (data.push !== undefined) patch["push_enabled"] = data.push;

    const { error } = await supabase
      .from("notification_preferences")
      .upsert(patch, { onConflict: "user_id,notification_type" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* --------------------------------- Teste ---------------------------------- */

export const sendTestNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as { userId: string };
    const { sendTestPush } = await import("@/lib/notifications/service.server");
    const result = await sendTestPush(userId);
    return { sent: result.sent };
  });

/* ------------------------------- Diagnóstico ------------------------------ */

/**
 * Checklist do lado do servidor: chaves VAPID, dispositivos registrados e
 * último envio bem-sucedido. O cliente complementa com permissão/SW.
 */
export const getPushDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const { data } = await supabase
      .from("push_subscriptions")
      .select("id, last_sent_at, failure_count")
      .eq("user_id", userId);

    const devices = (data ?? []) as { last_sent_at: string | null; failure_count: number | null }[];
    const lastSentAt = devices
      .map((d) => d.last_sent_at)
      .filter((v): v is string => Boolean(v))
      .sort()
      .at(-1) ?? null;

    return {
      vapidConfigured: Boolean(process.env["VAPID_PUBLIC_KEY"] && process.env["VAPID_PRIVATE_KEY"]),
      deviceCount: devices.length,
      failingDevices: devices.filter((d) => (d.failure_count ?? 0) > 0).length,
      lastSentAt,
    };
  });
