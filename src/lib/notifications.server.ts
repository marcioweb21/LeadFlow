import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { NOTIFICATION_TYPES, TYPE_BY_KEY, type NotifPriority, type NotifRole } from "@/lib/notifications/catalog";

type Settings = {
  user_id: string;
  organization_id: string;
  smart_mode: boolean;
  in_app_enabled: boolean;
  push_enabled: boolean;
  email_enabled: boolean;
  grouping_enabled: boolean;
  group_window_minutes: number;
  max_per_hour: number;
  max_per_day: number;
  min_gap_minutes: number;
  quiet_start: string;
  quiet_end: string;
  allow_critical_outside_hours: boolean;
  daily_digest: boolean;
  timezone: string;
};

type Pref = {
  notification_type: string;
  enabled: boolean;
  in_app_enabled: boolean;
  push_enabled: boolean;
  email_enabled: boolean;
  cooldown_minutes: number;
};

export type DispatchInput = {
  orgId: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  priority?: NotifPriority;
  actionUrl?: string | null;
  actionLabel?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  leadId?: string | null;
  /** Impede que o mesmo evento gere duas notificações para o mesmo usuário. */
  dedupeKey?: string | null;
  /** Chave de agrupamento de eventos semelhantes. */
  groupKey?: string | null;
  source?: string;
};

export async function ensureSettings(orgId: string, userId: string): Promise<Settings> {
  const { data } = await supabaseAdmin.from("notification_settings").select("*").eq("user_id", userId).maybeSingle();
  if (data) return data as unknown as Settings;
  const { data: created } = await supabaseAdmin
    .from("notification_settings")
    .insert({ user_id: userId, organization_id: orgId } as never)
    .select("*")
    .single();
  return created as unknown as Settings;
}

export async function roleOf(orgId: string, userId: string): Promise<NotifRole> {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("organization_id", orgId)
    .eq("user_id", userId);
  const roles = (data ?? []).map((r) => r.role as NotifRole);
  const order: NotifRole[] = ["admin", "ceo", "manager", "closer", "sdr", "viewer"];
  return order.find((r) => roles.includes(r)) ?? "sdr";
}

async function prefsOf(userId: string) {
  const { data } = await supabaseAdmin.from("notification_preferences").select("*").eq("user_id", userId);
  const map = new Map<string, Pref>();
  for (const row of (data ?? []) as unknown as Pref[]) map.set(row.notification_type, row);
  return map;
}

function localMinutes(tz: string, at = new Date()) {
  const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false });
  const [h, m] = fmt.format(at).split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function parseTime(value: string) {
  const [h, m] = value.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function withinQuietWindow(settings: Settings) {
  const now = localMinutes(settings.timezone);
  const start = parseTime(settings.quiet_start);
  const end = parseTime(settings.quiet_end);
  return start <= end ? now >= start && now < end : now >= start || now < end;
}

export function isTypeEnabled(role: NotifRole, type: string, settings: Settings, pref?: Pref) {
  const def = TYPE_BY_KEY.get(type);
  if (!def) return false;
  if (!def.allowedRoles.includes(role)) return false;
  if (pref) return pref.enabled;
  if (settings.smart_mode) return def.smartRoles.includes(role);
  return false;
}

/**
 * Núcleo do sistema: valida permissão, preferências, horário, cooldown,
 * duplicidade, limites e agrupamento antes de registrar a notificação.
 */
export async function dispatch(input: DispatchInput): Promise<{ status: string; id?: string }> {
  const def = TYPE_BY_KEY.get(input.type);
  if (!def) return { status: "unknown_type" };

  const settings = await ensureSettings(input.orgId, input.userId);
  const role = await roleOf(input.orgId, input.userId);
  const prefs = await prefsOf(input.userId);
  const pref = prefs.get(input.type);

  if (!isTypeEnabled(role, input.type, settings, pref)) return { status: "disabled" };

  const priority = input.priority ?? def.priority;
  const critical = priority === "critical";

  // Horário de silêncio
  if (!withinQuietWindow(settings) && !(critical && settings.allow_critical_outside_hours)) {
    return { status: "quiet_hours" };
  }

  // Deduplicação
  if (input.dedupeKey) {
    const { data: dup } = await supabaseAdmin
      .from("notifications")
      .select("id")
      .eq("user_id", input.userId)
      .eq("dedupe_key", input.dedupeKey)
      .maybeSingle();
    if (dup) return { status: "duplicate" };
  }

  const now = Date.now();
  const cooldown = pref?.cooldown_minutes ?? def.defaultCooldown;
  const gap = Math.max(cooldown, settings.min_gap_minutes);
  const groupKey = input.groupKey ?? null;

  // Cooldown + agrupamento de eventos semelhantes
  if (!critical || settings.grouping_enabled) {
    const since = new Date(now - gap * 60000).toISOString();
    const { data: recent } = await supabaseAdmin
      .from("notifications")
      .select("id, grouped_count, title, created_at")
      .eq("user_id", input.userId)
      .eq("type", input.type)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1);
    const last = recent?.[0];
    if (last && gap > 0) {
      if (!settings.grouping_enabled) return { status: "cooldown" };
      const count = (last.grouped_count ?? 1) + 1;
      await supabaseAdmin
        .from("notifications")
        .update({
          grouped_count: count,
          title: input.title,
          body: count > 1 ? `${input.message} (${count} atualizações agrupadas)` : input.message,
          read_at: null,
          priority,
          action_url: input.actionUrl ?? null,
          action_label: input.actionLabel ?? null,
          dedupe_key: input.dedupeKey ?? null,
        } as never)
        .eq("id", last.id);
      if (groupKey) {
        await supabaseAdmin
          .from("notification_groups")
          .upsert(
            {
              user_id: input.userId,
              organization_id: input.orgId,
              group_key: groupKey,
              notification_type: input.type,
              count,
              last_event_at: new Date().toISOString(),
              notification_id: last.id,
            } as never,
            { onConflict: "user_id,group_key" },
          )
          .select("id");
      }
      return { status: "grouped", id: last.id };
    }
  }

  // Limites por hora e por dia (afetam o push, nunca o registro no CRM)
  const hourAgo = new Date(now - 3600000).toISOString();
  const dayAgo = new Date(now - 86400000).toISOString();
  const [{ count: hourCount }, { count: dayCount }] = await Promise.all([
    supabaseAdmin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", input.userId)
      .eq("delivered_push", true)
      .gte("created_at", hourAgo),
    supabaseAdmin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", input.userId)
      .eq("delivered_push", true)
      .gte("created_at", dayAgo),
  ]);

  const pushAllowed =
    settings.push_enabled &&
    (pref?.push_enabled ?? true) &&
    (hourCount ?? 0) < settings.max_per_hour &&
    (dayCount ?? 0) < settings.max_per_day;

  if (!settings.in_app_enabled && !pushAllowed) return { status: "channels_off" };

  const { data: created, error } = await supabaseAdmin
    .from("notifications")
    .insert({
      organization_id: input.orgId,
      user_id: input.userId,
      lead_id: input.leadId ?? null,
      type: input.type,
      category: def.category,
      priority,
      title: input.title,
      body: input.message,
      action_url: input.actionUrl ?? null,
      action_label: input.actionLabel ?? null,
      entity_type: input.entityType ?? null,
      entity_id: input.entityId ?? null,
      source: input.source ?? "engine",
      group_key: groupKey,
      dedupe_key: input.dedupeKey ?? null,
      delivered_push: pushAllowed,
    } as never)
    .select("id")
    .single();

  if (error) return { status: "error" };
  if (groupKey) {
    await supabaseAdmin.from("notification_groups").upsert(
      {
        user_id: input.userId,
        organization_id: input.orgId,
        group_key: groupKey,
        notification_type: input.type,
        count: 1,
        notification_id: created!.id,
        last_event_at: new Date().toISOString(),
      } as never,
      { onConflict: "user_id,group_key" },
    );
  }
  return { status: pushAllowed ? "sent_push" : "sent_in_app", id: created!.id };
}

/* ------------------------------------------------------------------ */
/* Eventos disparados pelo CRM                                         */
/* ------------------------------------------------------------------ */

export async function notifyLeadAssigned(orgId: string, leadId: string, ownerId: string | null, leadName: string) {
  if (!ownerId) return;
  await dispatch({
    orgId,
    userId: ownerId,
    type: "lead_assigned",
    title: "🔥 NOVA OPORTUNIDADE",
    message: `${leadName} acabou de entrar no seu atendimento.`,
    actionUrl: `/leads?lead=${leadId}`,
    actionLabel: "Abrir lead",
    entityType: "lead",
    entityId: leadId,
    leadId,
    dedupeKey: `lead_assigned:${leadId}:${ownerId}`,
    groupKey: "novos_leads",
    source: "crm",
  }).catch(() => null);
}

export async function notifySaleWon(orgId: string, leadId: string, leadName: string, value: number | null, actorId: string) {
  const money = value ? value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "valor não informado";
  const { data: members } = await supabaseAdmin.from("profiles").select("id").eq("organization_id", orgId);
  await Promise.all(
    (members ?? []).map((m) =>
      dispatch({
        orgId,
        userId: m.id,
        type: "sale_won",
        title: m.id === actorId ? "🏆 VENDA REALIZADA" : "💰 VENDA CONFIRMADA",
        message: `${leadName} fechou um contrato de ${money}.`,
        actionUrl: `/leads?lead=${leadId}`,
        actionLabel: "Ver negócio",
        entityType: "lead",
        entityId: leadId,
        leadId,
        dedupeKey: `sale_won:${leadId}:${m.id}`,
        source: "crm",
      }).catch(() => null),
    ),
  );
}

export async function notifyOpportunityReady(orgId: string, leadId: string, leadName: string) {
  const { data: closers } = await supabaseAdmin
    .from("user_roles")
    .select("user_id, role")
    .eq("organization_id", orgId)
    .in("role", ["closer", "admin"]);
  await Promise.all(
    (closers ?? []).map((c) =>
      dispatch({
        orgId,
        userId: c.user_id,
        type: "opportunity_ready",
        title: "🔥 OPORTUNIDADE PRONTA",
        message: `${leadName} foi qualificado e está pronto para avançar.`,
        actionUrl: `/leads?lead=${leadId}`,
        actionLabel: "Abrir oportunidade",
        entityType: "lead",
        entityId: leadId,
        leadId,
        dedupeKey: `opportunity_ready:${leadId}:${c.user_id}`,
        groupKey: "oportunidades_qualificadas",
        source: "crm",
      }).catch(() => null),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Detecção periódica (varredura)                                      */
/* ------------------------------------------------------------------ */

const SLA_MINUTES = 30;
const HOT_SCORE = 70;
const STALL_HOURS = 48;

function bucket(minutes: number) {
  return Math.floor(Date.now() / (minutes * 60000));
}

function plural(n: number, one: string, many: string) {
  return n === 1 ? one : many;
}

/** Varredura idempotente da operação — cria apenas notificações acionáveis. */
export async function scanOrganization(orgId: string) {
  const now = Date.now();
  const results: string[] = [];

  const [{ data: members }, { data: leads }, { data: tasks }, { data: appointments }] = await Promise.all([
    supabaseAdmin.from("profiles").select("id, full_name").eq("organization_id", orgId),
    supabaseAdmin
      .from("leads")
      .select("id, name, owner_id, score, status, stage_id, created_at, updated_at, qualified_at, next_action_at, deal_value")
      .eq("organization_id", orgId)
      .gte("created_at", new Date(now - 45 * 86400000).toISOString()),
    supabaseAdmin
      .from("tasks")
      .select("id, title, assigned_to, due_at, status, completed_at")
      .eq("organization_id", orgId)
      .gte("due_at", new Date(now - 30 * 86400000).toISOString()),
    supabaseAdmin
      .from("appointments")
      .select("id, lead_id, owner_id, starts_at, status")
      .eq("organization_id", orgId)
      .gte("starts_at", new Date(now - 3600000).toISOString())
      .lte("starts_at", new Date(now + 6 * 3600000).toISOString()),
  ]);

  const allLeads = leads ?? [];
  const allTasks = tasks ?? [];
  const openLeads = allLeads.filter((l) => l.status === "open");

  const push = async (input: DispatchInput) => {
    const r = await dispatch(input).catch(() => ({ status: "error" }));
    results.push(`${input.type}:${r.status}`);
  };

  /* -------- Individual -------- */
  for (const member of members ?? []) {
    const uid = member.id;
    const myLeads = openLeads.filter((l) => l.owner_id === uid);

    // Lead sem primeiro atendimento (SLA)
    const unattended = myLeads.filter(
      (l) => !l.qualified_at && now - new Date(l.created_at).getTime() > SLA_MINUTES * 60000,
    );
    if (unattended.length) {
      const first = unattended[0]!;
      const minutes = Math.round((now - new Date(first.created_at).getTime()) / 60000);
      await push({
        orgId,
        userId: uid,
        type: "lead_unattended",
        title: "🚨 LEAD ESPERANDO",
        message:
          unattended.length === 1
            ? `${first.name} está há ${minutes} minutos sem primeiro contato.`
            : `${unattended.length} leads estão sem primeiro contato há mais de ${SLA_MINUTES} minutos.`,
        actionUrl: "/leads?filter=sem-atendimento",
        actionLabel: "Atender agora",
        entityType: "lead",
        entityId: first.id,
        leadId: first.id,
        dedupeKey: `lead_unattended:${uid}:${unattended.length}:${bucket(60)}`,
        groupKey: "leads_sem_atendimento",
        source: "scan",
      });
    }

    // Lead quente
    const hot = myLeads.filter((l) => (l.score ?? 0) >= HOT_SCORE && !l.qualified_at);
    if (hot.length) {
      const first = hot[0]!;
      await push({
        orgId,
        userId: uid,
        type: "lead_hot",
        title: "🔥 LEAD QUENTE",
        message:
          hot.length === 1
            ? `${first.name} recebeu uma alta pontuação e está aguardando atendimento.`
            : `${hot.length} leads quentes estão aguardando atendimento.`,
        actionUrl: "/leads?filter=quentes",
        actionLabel: "Abrir lead",
        entityType: "lead",
        entityId: first.id,
        leadId: first.id,
        dedupeKey: `lead_hot:${uid}:${hot.length}:${bucket(120)}`,
        groupKey: "leads_quentes",
        source: "scan",
      });
    }

    // Tarefas atrasadas (sempre agregadas)
    const overdue = allTasks.filter((t) => t.assigned_to === uid && t.status === "pending" && new Date(t.due_at).getTime() < now);
    if (overdue.length) {
      await push({
        orgId,
        userId: uid,
        type: "task_overdue",
        title: overdue.length > 1 ? "🚨 SITUAÇÃO CRÍTICA" : "⚠️ TAREFA ATRASADA",
        message:
          overdue.length === 1
            ? "Você tem uma tarefa atrasada."
            : `Você tem ${overdue.length} tarefas atrasadas.`,
        priority: overdue.length > 3 ? "critical" : "warning",
        actionUrl: "/tarefas",
        actionLabel: "Ver tarefas",
        entityType: "task",
        entityId: overdue[0]!.id,
        dedupeKey: `task_overdue:${uid}:${overdue.length}:${bucket(180)}`,
        source: "scan",
      });
    }

    // Próxima tarefa
    const next = allTasks
      .filter((t) => t.assigned_to === uid && t.status === "pending")
      .map((t) => ({ t, diff: new Date(t.due_at).getTime() - now }))
      .filter((x) => x.diff > 0 && x.diff <= 30 * 60000)
      .sort((a, b) => a.diff - b.diff)[0];
    if (next) {
      await push({
        orgId,
        userId: uid,
        type: "task_next",
        title: "⏰ PRÓXIMO PRAZO",
        message: `Sua próxima tarefa vence em ${Math.max(1, Math.round(next.diff / 60000))} minutos.`,
        actionUrl: "/tarefas",
        actionLabel: "Abrir tarefa",
        entityType: "task",
        entityId: next.t.id,
        dedupeKey: `task_next:${next.t.id}`,
        source: "scan",
      });
    }

    // Follow-ups
    const followupDue = myLeads.filter((l) => {
      if (!l.next_action_at) return false;
      const at = new Date(l.next_action_at).getTime();
      return at >= now && at - now <= 12 * 3600000;
    });
    const followupLate = myLeads.filter((l) => l.next_action_at && new Date(l.next_action_at).getTime() < now);
    if (followupDue.length) {
      await push({
        orgId,
        userId: uid,
        type: "followup_due",
        title: "🔁 HORA DO FOLLOW-UP",
        message: `Você tem ${followupDue.length} ${plural(followupDue.length, "contato", "contatos")} para retomar hoje.`,
        actionUrl: "/leads?filter=follow-up",
        actionLabel: "Ver follow-ups",
        entityType: "lead",
        entityId: followupDue[0]!.id,
        dedupeKey: `followup_due:${uid}:${followupDue.length}:${bucket(240)}`,
        groupKey: "followups",
        source: "scan",
      });
    }
    if (followupLate.length) {
      await push({
        orgId,
        userId: uid,
        type: "followup_overdue",
        title: "⚠️ FOLLOW-UP ATRASADO",
        message: `${followupLate.length} ${plural(followupLate.length, "retomada passou", "retomadas passaram")} do prazo.`,
        actionUrl: "/leads?filter=follow-up",
        actionLabel: "Ver follow-ups",
        entityType: "lead",
        entityId: followupLate[0]!.id,
        dedupeKey: `followup_overdue:${uid}:${followupLate.length}:${bucket(240)}`,
        groupKey: "followups",
        source: "scan",
      });
    }

    // Reunião próxima
    const meeting = (appointments ?? [])
      .filter((a) => a.owner_id === uid && a.status !== "cancelled")
      .map((a) => ({ a, diff: new Date(a.starts_at).getTime() - now }))
      .filter((x) => x.diff > 0 && x.diff <= 45 * 60000)
      .sort((x, y) => x.diff - y.diff)[0];
    if (meeting) {
      const lead = allLeads.find((l) => l.id === meeting.a.lead_id);
      await push({
        orgId,
        userId: uid,
        type: "meeting_soon",
        title: "📅 REUNIÃO SE APROXIMANDO",
        message: `Você tem uma reunião${lead ? ` com ${lead.name}` : ""} em ${Math.max(1, Math.round(meeting.diff / 60000))} minutos.`,
        actionUrl: lead ? `/leads?lead=${lead.id}` : "/agendamentos",
        actionLabel: "Abrir oportunidade",
        entityType: "appointment",
        entityId: meeting.a.id,
        leadId: meeting.a.lead_id,
        dedupeKey: `meeting_soon:${meeting.a.id}`,
        source: "scan",
      });
    }

    // Oportunidade parada
    const stalled = myLeads.filter(
      (l) => l.qualified_at && now - new Date(l.updated_at).getTime() > STALL_HOURS * 3600000,
    );
    if (stalled.length) {
      const first = stalled[0]!;
      const days = Math.floor((now - new Date(first.updated_at).getTime()) / 86400000);
      await push({
        orgId,
        userId: uid,
        type: "opportunity_stalled",
        title: "⚠️ OPORTUNIDADE PARADA",
        message:
          stalled.length === 1
            ? `A negociação com ${first.name} está há ${days} dias sem movimentação.`
            : `${stalled.length} oportunidades estão há mais de ${STALL_HOURS}h sem movimentação.`,
        actionUrl: "/pipeline",
        actionLabel: "Abrir oportunidade",
        entityType: "lead",
        entityId: first.id,
        leadId: first.id,
        dedupeKey: `opportunity_stalled:${uid}:${stalled.length}:${bucket(720)}`,
        groupKey: "oportunidades_paradas",
        source: "scan",
      });
    }

    // Reconhecimento
    const doneToday = allTasks.filter(
      (t) =>
        t.assigned_to === uid &&
        t.status === "done" &&
        t.completed_at &&
        new Date(t.completed_at).toDateString() === new Date().toDateString(),
    ).length;
    if (doneToday >= 5) {
      await push({
        orgId,
        userId: uid,
        type: "positive_streak",
        title: doneToday >= 10 ? "🚀 ESTÁ VOANDO" : "🔥 BOM RITMO",
        message: `Você concluiu ${doneToday} tarefas hoje.`,
        actionUrl: "/tarefas",
        actionLabel: "Ver tarefas",
        dedupeKey: `positive_streak:${uid}:${new Date().toDateString()}:${doneToday >= 10 ? "10" : "5"}`,
        source: "scan",
      });
    }
  }

  /* -------- Gestão / CEO -------- */
  const { data: leadership } = await supabaseAdmin
    .from("user_roles")
    .select("user_id, role")
    .eq("organization_id", orgId)
    .in("role", ["manager", "ceo", "admin"]);
  const leaders = [...new Set((leadership ?? []).map((r) => r.user_id))];

  const teamUnattended = openLeads.filter(
    (l) => !l.qualified_at && now - new Date(l.created_at).getTime() > SLA_MINUTES * 60000,
  ).length;
  const teamOverdue = allTasks.filter((t) => t.status === "pending" && new Date(t.due_at).getTime() < now).length;
  const teamStalled = openLeads.filter(
    (l) => l.qualified_at && now - new Date(l.updated_at).getTime() > STALL_HOURS * 3600000,
  ).length;
  const last2h = allLeads.filter((l) => now - new Date(l.created_at).getTime() <= 2 * 3600000).length;
  const last7 = allLeads.filter((l) => now - new Date(l.created_at).getTime() <= 7 * 86400000);
  const prev7 = allLeads.filter((l) => {
    const age = now - new Date(l.created_at).getTime();
    return age > 7 * 86400000 && age <= 14 * 86400000;
  });
  const rate = (arr: typeof allLeads) => (arr.length ? (arr.filter((l) => l.status === "won").length / arr.length) * 100 : 0);
  const convNow = rate(last7);
  const convPrev = rate(prev7);
  const soldToday = allLeads
    .filter((l) => l.status === "won" && now - new Date(l.updated_at).getTime() <= 86400000)
    .reduce((sum, l) => sum + Number(l.deal_value ?? 0), 0);

  for (const uid of leaders) {
    if (teamUnattended >= 3) {
      await push({
        orgId,
        userId: uid,
        type: "team_unattended",
        title: "🚨 ATENÇÃO NO TIME",
        message: `${teamUnattended} leads estão sem atendimento há mais de ${SLA_MINUTES} minutos.`,
        actionUrl: "/leads?filter=sem-atendimento",
        actionLabel: "Ver leads",
        dedupeKey: `team_unattended:${uid}:${teamUnattended}:${bucket(120)}`,
        source: "scan",
      });
    }
    if (teamOverdue >= 5) {
      await push({
        orgId,
        userId: uid,
        type: "team_tasks_overdue",
        title: "🚨 SITUAÇÃO CRÍTICA",
        message: `O time possui ${teamOverdue} tarefas atrasadas.`,
        actionUrl: "/tarefas",
        actionLabel: "Ver tarefas",
        dedupeKey: `team_tasks_overdue:${uid}:${teamOverdue}:${bucket(240)}`,
        source: "scan",
      });
    }
    if (teamStalled >= 3) {
      await push({
        orgId,
        userId: uid,
        type: "team_stalled",
        title: "⚠️ OPORTUNIDADES PARADAS",
        message: `${teamStalled} oportunidades estão sem movimentação há mais de ${STALL_HOURS} horas.`,
        actionUrl: "/pipeline",
        actionLabel: "Ver pipeline",
        dedupeKey: `team_stalled:${uid}:${teamStalled}:${bucket(720)}`,
        source: "scan",
      });
    }
    if (last2h >= 8) {
      await push({
        orgId,
        userId: uid,
        type: "team_volume_spike",
        title: "🔥 OPERAÇÃO ACELEROU",
        message: `${last2h} novos leads entraram nas últimas 2 horas.`,
        actionUrl: "/dashboard",
        actionLabel: "Ver operação",
        dedupeKey: `team_volume_spike:${uid}:${last2h}:${bucket(240)}`,
        source: "scan",
      });
    }
    if (prev7.length >= 5 && convPrev > 0 && convNow < convPrev * 0.85) {
      await push({
        orgId,
        userId: uid,
        type: "conversion_drop",
        title: "📉 ALERTA DE PERFORMANCE",
        message: `A conversão caiu ${Math.round(((convPrev - convNow) / convPrev) * 100)}% nos últimos 7 dias.`,
        actionUrl: "/analytics",
        actionLabel: "Ver indicadores",
        dedupeKey: `conversion_drop:${uid}:${bucket(1440)}`,
        source: "scan",
      });
    }
    if (soldToday > 0) {
      await push({
        orgId,
        userId: uid,
        type: "revenue_today",
        title: "💰 VENDA CONFIRMADA",
        message: `O time fechou ${soldToday.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} hoje.`,
        actionUrl: "/dashboard",
        actionLabel: "Ver vendas",
        dedupeKey: `revenue_today:${uid}:${new Date().toDateString()}:${Math.round(soldToday)}`,
        source: "scan",
      });
    }
    // Anomalia: volume subindo com atendimento caindo
    if (prev7.length >= 5 && last7.length > prev7.length * 1.5 && convNow < convPrev * 0.8) {
      await push({
        orgId,
        userId: uid,
        type: "operation_anomaly",
        title: "🚨 ALERTA DE OPERAÇÃO",
        message: `O volume de leads aumentou ${Math.round((last7.length / prev7.length - 1) * 100)}%, mas a conversão caiu ${Math.round(((convPrev - convNow) / convPrev) * 100)}%.`,
        actionUrl: "/analytics",
        actionLabel: "Investigar",
        dedupeKey: `operation_anomaly:${uid}:${bucket(720)}`,
        source: "scan",
      });
    }
  }

  /* -------- Resumo diário (para quem ativou) -------- */
  const { data: digestUsers } = await supabaseAdmin
    .from("notification_settings")
    .select("user_id")
    .eq("organization_id", orgId)
    .eq("daily_digest", true);
  for (const u of digestUsers ?? []) {
    const uid = u.user_id;
    const role = await roleOf(orgId, uid);
    const mine = openLeads.filter((l) => l.owner_id === uid);
    const myOverdue = allTasks.filter((t) => t.assigned_to === uid && t.status === "pending" && new Date(t.due_at).getTime() < now).length;
    const myToday = allTasks.filter(
      (t) => t.assigned_to === uid && t.status === "pending" && new Date(t.due_at).toDateString() === new Date().toDateString(),
    ).length;
    const leaderView = role === "manager" || role === "ceo" || role === "admin";
    await push({
      orgId,
      userId: uid,
      type: "daily_summary",
      title: leaderView ? "📊 RESUMO DO TIME" : "☀️ SEU RESUMO DE HOJE",
      message: leaderView
        ? `${allLeads.filter((l) => now - new Date(l.created_at).getTime() <= 86400000).length} novos leads · ${teamUnattended} aguardando atendimento · ${openLeads.length} oportunidades abertas · ${soldToday.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} em vendas.`
        : `${mine.length} oportunidades abertas · ${myToday} tarefas para hoje · ${myOverdue} atrasadas.`,
      actionUrl: leaderView ? "/dashboard" : "/inicio",
      actionLabel: leaderView ? "Ver dashboard" : "Abrir meu dia",
      dedupeKey: `daily_summary:${uid}:${new Date().toDateString()}`,
      source: "scan",
    });
  }

  return results;
}
