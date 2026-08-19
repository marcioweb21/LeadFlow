import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

const settingsSchema = z.object({
  smartMode: z.boolean().optional(),
  inAppEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  groupingEnabled: z.boolean().optional(),
  maxPerHour: z.number().min(1).max(60).optional(),
  maxPerDay: z.number().min(1).max(300).optional(),
  minGapMinutes: z.number().min(0).max(240).optional(),
  quietStart: z.string().optional(),
  quietEnd: z.string().optional(),
  allowCriticalOutsideHours: z.boolean().optional(),
  dailyDigest: z.boolean().optional(),
});

const prefSchema = z.object({
  notificationType: z.string(),
  enabled: z.boolean(),
  inAppEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  cooldownMinutes: z.number().min(0).max(1440).optional(),
});

/** Lista as notificações do usuário autenticado (RLS garante o isolamento). */
export const listMyNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("notifications")
      .select(
        "id, type, category, priority, title, body, action_url, action_label, entity_type, entity_id, lead_id, source, grouped_count, delivered_push, read_at, created_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(60);
    return data ?? [];
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .is("read_at", null);
    if (data.id) query = query.eq("id", data.id);
    await query;
    return { ok: true };
  });

/** Varredura da operação: detecta eventos e gera notificações inteligentes. */
export const runNotificationScan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { scanOrganization } = await import("@/lib/notifications.server");
    const results = await scanOrganization(orgId).catch(() => [] as string[]);
    return { ok: true, results };
  });

/** Configuração do usuário autenticado (ou de um membro, quando admin). */
export const getNotificationConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ userId: z.string().uuid().optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const target = data.userId ?? userId;
    if (target !== userId) {
      const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (!isAdmin) throw new Error("Apenas administradores podem editar preferências de outros membros");
    }
    const { ensureSettings, roleOf } = await import("@/lib/notifications.server");
    const settings = await ensureSettings(orgId, target);
    const role = await roleOf(orgId, target);
    const { data: prefs } = await supabase.from("notification_preferences").select("*").eq("user_id", target);
    return { settings, role, prefs: prefs ?? [], userId: target };
  });

export const saveNotificationConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid().optional(),
        settings: settingsSchema.optional(),
        prefs: z.array(prefSchema).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const target = data.userId ?? userId;
    if (target !== userId) {
      const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (!isAdmin) throw new Error("Apenas administradores podem editar preferências de outros membros");
    }
    const { ensureSettings } = await import("@/lib/notifications.server");
    await ensureSettings(orgId, target);

    if (data.settings) {
      const s = data.settings;
      const patch: Record<string, unknown> = {};
      if (s.smartMode !== undefined) patch["smart_mode"] = s.smartMode;
      if (s.inAppEnabled !== undefined) patch["in_app_enabled"] = s.inAppEnabled;
      if (s.pushEnabled !== undefined) patch["push_enabled"] = s.pushEnabled;
      if (s.emailEnabled !== undefined) patch["email_enabled"] = s.emailEnabled;
      if (s.groupingEnabled !== undefined) patch["grouping_enabled"] = s.groupingEnabled;
      if (s.maxPerHour !== undefined) patch["max_per_hour"] = s.maxPerHour;
      if (s.maxPerDay !== undefined) patch["max_per_day"] = s.maxPerDay;
      if (s.minGapMinutes !== undefined) patch["min_gap_minutes"] = s.minGapMinutes;
      if (s.quietStart) patch["quiet_start"] = s.quietStart;
      if (s.quietEnd) patch["quiet_end"] = s.quietEnd;
      if (s.allowCriticalOutsideHours !== undefined) patch["allow_critical_outside_hours"] = s.allowCriticalOutsideHours;
      if (s.dailyDigest !== undefined) patch["daily_digest"] = s.dailyDigest;
      if (Object.keys(patch).length) {
        const { error } = await supabase.from("notification_settings").update(patch as never).eq("user_id", target);
        if (error) throw new Error(error.message);
      }
    }

    if (data.prefs?.length) {
      const rows = data.prefs.map((p) => ({
        user_id: target,
        organization_id: orgId,
        notification_type: p.notificationType,
        enabled: p.enabled,
        in_app_enabled: p.inAppEnabled ?? true,
        push_enabled: p.pushEnabled ?? true,
        email_enabled: p.emailEnabled ?? false,
        cooldown_minutes: p.cooldownMinutes ?? 60,
      }));
      const { error } = await supabase
        .from("notification_preferences")
        .upsert(rows as never, { onConflict: "user_id,notification_type" });
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

/** Volta o membro para o Modo Inteligente removendo ajustes manuais. */
export const resetNotificationPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ userId: z.string().uuid().optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const target = data.userId ?? userId;
    if (target !== userId) {
      const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (!isAdmin) throw new Error("Apenas administradores podem editar preferências de outros membros");
    }
    await supabase.from("notification_preferences").delete().eq("user_id", target);
    await supabase.from("notification_settings").update({ smart_mode: true } as never).eq("user_id", target);
    return { ok: true };
  });
