/**
 * Motor central de notificações do Lead Flow.
 *
 * Fluxo: evento → destinatários → permissões → preferências → horário de
 * silêncio → deduplicação/agrupamento → registro em `notifications` → push.
 *
 * Toda criação de notificação do sistema deve passar por `dispatchNotification`
 * para evitar lógica duplicada e spam.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { resolveAccess } from "@/lib/access-control";
import { typeDef, type NotificationPriority } from "@/lib/notifications/catalog";
import { sendPush, type StoredSubscription } from "@/lib/notifications/push.server";

type Settings = {
  in_app_enabled: boolean;
  push_enabled: boolean;
  quiet_start: string;
  quiet_end: string;
  allow_critical_outside_hours: boolean;
  grouping_enabled: boolean;
  group_window_minutes: number;
  timezone: string;
};

const DEFAULT_SETTINGS: Settings = {
  in_app_enabled: true,
  push_enabled: true,
  quiet_start: "22:00:00",
  quiet_end: "08:00:00",
  allow_critical_outside_hours: true,
  grouping_enabled: true,
  group_window_minutes: 5,
  timezone: "America/Sao_Paulo",
};

export type DispatchInput = {
  orgId: string;
  /** Destinatários explícitos. Quando vazio, notifica todos os membros ativos. */
  userIds?: (string | null | undefined)[];
  type: string;
  title: string;
  body?: string;
  priority?: NotificationPriority;
  entityType?: string | null;
  entityId?: string | null;
  leadId?: string | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
  /** Chave de idempotência: o mesmo evento nunca gera duas notificações. */
  dedupeKey?: string | null;
  /** Chave de agrupamento (ex.: "new_lead") para evitar rajadas. */
  groupKey?: string | null;
  source?: string;
};

function minutesOfDay(time: string): number {
  const [h = "0", m = "0"] = time.split(":");
  return Number(h) * 60 + Number(m);
}

/** Horário local do usuário em minutos, respeitando o fuso configurado. */
function localMinutes(timezone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    return hour * 60 + minute;
  } catch {
    const now = new Date();
    return now.getUTCHours() * 60 + now.getUTCMinutes();
  }
}

function isQuietNow(settings: Settings): boolean {
  const start = minutesOfDay(settings.quiet_start);
  const end = minutesOfDay(settings.quiet_end);
  if (start === end) return false;
  const now = localMinutes(settings.timezone);
  return start < end ? now >= start && now < end : now >= start || now < end;
}

async function loadSettings(userIds: string[]): Promise<Map<string, Settings>> {
  const map = new Map<string, Settings>();
  if (!userIds.length) return map;
  const { data } = await supabaseAdmin
    .from("notification_settings")
    .select(
      "user_id, in_app_enabled, push_enabled, quiet_start, quiet_end, allow_critical_outside_hours, grouping_enabled, group_window_minutes, timezone",
    )
    .in("user_id", userIds);
  for (const row of data ?? []) {
    const { user_id: userId, ...rest } = row as Settings & { user_id: string };
    map.set(userId, { ...DEFAULT_SETTINGS, ...rest });
  }
  return map;
}

async function loadPreferences(userIds: string[], type: string) {
  const map = new Map<
    string,
    { enabled: boolean; in_app_enabled: boolean; push_enabled: boolean }
  >();
  if (!userIds.length) return map;
  const { data } = await supabaseAdmin
    .from("notification_preferences")
    .select("user_id, enabled, in_app_enabled, push_enabled")
    .eq("notification_type", type)
    .in("user_id", userIds);
  for (const row of data ?? []) {
    map.set(row.user_id, {
      enabled: row.enabled,
      in_app_enabled: row.in_app_enabled,
      push_enabled: row.push_enabled,
    });
  }
  return map;
}

/** Membros ativos do workspace. */
async function activeMembers(orgId: string): Promise<string[]> {
  const { data } = await supabaseAdmin
    .from("workspace_members")
    .select("user_id")
    .eq("organization_id", orgId)
    .eq("status", "active");
  return (data ?? []).map((m) => m.user_id);
}

/** O usuário pode receber notificações deste tipo (permissões do CRM)? */
async function canReceive(userId: string, type: string): Promise<boolean> {
  const required = typeDef(type).module;
  if (!required) return true;
  const access = await resolveAccess(supabaseAdmin as never, userId);
  return access.full || access.modules.includes(required);
}

export async function pushToUser(userId: string, payload: Parameters<typeof sendPush>[1]) {
  const { data: subs } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (!subs?.length) return { sent: 0 };

  let sent = 0;
  for (const sub of subs as StoredSubscription[]) {
    const result = await sendPush(sub, payload);
    if (result.ok) {
      sent += 1;
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ last_sent_at: new Date().toISOString(), failure_count: 0 })
        .eq("id", sub.id);
    } else if (result.gone) {
      await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
    } else {
      const { data: current } = await supabaseAdmin
        .from("push_subscriptions")
        .select("failure_count")
        .eq("id", sub.id)
        .maybeSingle();
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ failure_count: (current?.failure_count ?? 0) + 1 })
        .eq("id", sub.id);
    }
  }
  return { sent };
}

/** Envia um push avulso (usado pelo teste de configuração). */
export async function sendTestPush(userId: string) {
  return pushToUser(userId, {
    title: "Notificações ativadas",
    body: "Seu Lead Flow está configurado corretamente para receber notificações.",
    url: "/inicio",
    tag: "leadflow-test",
    priority: "normal",
  });
}

/**
 * Cria a notificação para cada destinatário elegível e dispara o push.
 * Retorna quantas notificações foram efetivamente criadas.
 */
export async function dispatchNotification(input: DispatchInput): Promise<{ created: number }> {
  const def = typeDef(input.type);
  const priority = input.priority ?? def.priority;

  const explicit = (input.userIds ?? []).filter((id): id is string => Boolean(id));
  const recipients = Array.from(
    new Set(explicit.length ? explicit : await activeMembers(input.orgId)),
  );
  if (!recipients.length) return { created: 0 };

  const [settingsMap, prefsMap] = await Promise.all([
    loadSettings(recipients),
    loadPreferences(recipients, input.type),
  ]);

  let created = 0;

  for (const userId of recipients) {
    if (!(await canReceive(userId, input.type))) continue;

    const settings = settingsMap.get(userId) ?? DEFAULT_SETTINGS;
    const pref = prefsMap.get(userId);
    if (pref && pref.enabled === false) continue;

    const wantsInApp = settings.in_app_enabled && (pref?.in_app_enabled ?? true);
    const wantsPush = settings.push_enabled && (pref?.push_enabled ?? true);
    if (!wantsInApp && !wantsPush) continue;

    // ---- Agrupamento: evita dezenas de notificações iguais em poucos segundos.
    if (input.groupKey && settings.grouping_enabled) {
      const windowStart = new Date(
        Date.now() - settings.group_window_minutes * 60000,
      ).toISOString();
      const { data: group } = await supabaseAdmin
        .from("notification_groups")
        .select("id, count, notification_id, first_event_at")
        .eq("user_id", userId)
        .eq("group_key", input.groupKey)
        .is("closed_at", null)
        .maybeSingle();

      if (group && group.first_event_at >= windowStart && group.notification_id) {
        const count = group.count + 1;
        await supabaseAdmin
          .from("notification_groups")
          .update({ count, last_event_at: new Date().toISOString() })
          .eq("id", group.id);
        await supabaseAdmin
          .from("notifications")
          .update({
            title: `${count} ${def.label.toLowerCase()}s`,
            body: input.body ?? null,
            grouped_count: count,
            read_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", group.notification_id);
        continue; // agrupada: nada de push extra
      }

      if (group) {
        await supabaseAdmin
          .from("notification_groups")
          .update({ closed_at: new Date().toISOString() })
          .eq("id", group.id);
      }
    }

    // ---- Deduplicação idempotente por (user_id, dedupe_key).
    const insert = {
      organization_id: input.orgId,
      user_id: userId,
      type: input.type,
      category: def.category,
      title: input.title,
      body: input.body ?? null,
      priority,
      entity_type: input.entityType ?? null,
      entity_id: input.entityId ?? null,
      lead_id: input.leadId ?? null,
      action_url: input.actionUrl ?? null,
      action_label: input.actionLabel ?? null,
      dedupe_key: input.dedupeKey ?? null,
      group_key: input.groupKey ?? null,
      source: input.source ?? "system",
    };

    const { data: notification, error } = await supabaseAdmin
      .from("notifications")
      .upsert(insert, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true })
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[notifications] falha ao criar", error.message);
      continue;
    }
    if (!notification) continue; // duplicada — nada a fazer

    created += 1;

    if (input.groupKey && settings.grouping_enabled) {
      await supabaseAdmin.from("notification_groups").insert({
        organization_id: input.orgId,
        user_id: userId,
        group_key: input.groupKey,
        notification_type: input.type,
        notification_id: notification.id,
        count: 1,
      });
    }

    // ---- Push (respeita horário de silêncio).
    const quiet = isQuietNow(settings);
    const allowed = !quiet || (priority === "urgent" && settings.allow_critical_outside_hours);
    if (wantsPush && allowed) {
      const result = await pushToUser(userId, {
        title: input.title,
        body: input.body ?? "",
        url: input.actionUrl ?? "/inicio",
        tag: input.dedupeKey ?? input.type,
        priority,
        notificationId: notification.id,
      });
      if (result.sent > 0) {
        await supabaseAdmin
          .from("notifications")
          .update({ delivered_push: true })
          .eq("id", notification.id);
      }
    }
  }

  return { created };
}

/** Atalho seguro: nunca deixa uma falha de notificação quebrar o fluxo principal. */
export async function notifySafe(input: DispatchInput) {
  try {
    return await dispatchNotification(input);
  } catch (error) {
    console.error("[notifications] dispatch falhou", error);
    return { created: 0 };
  }
}
