import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { stageAutomation } from "@/lib/pipeline-config";

/* ------------------------------------------------------------------ */
/* Fuso horário                                                        */
/* ------------------------------------------------------------------ */

function tzOffsetMs(date: Date, timeZone: string) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value]));
  const asUTC = Date.UTC(
    Number(parts["year"]),
    Number(parts["month"]) - 1,
    Number(parts["day"]),
    Number(parts["hour"]) === 24 ? 0 : Number(parts["hour"]),
    Number(parts["minute"]),
    Number(parts["second"]),
  );
  return asUTC - date.getTime();
}

/** Converte data/hora local do fuso informado em um instante UTC. */
export function zonedToUtc(y: number, m: number, d: number, hh: number, mm: number, timeZone: string) {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = tzOffsetMs(new Date(guess), timeZone);
  return new Date(guess - offset);
}

/** Partes de calendário (ano/mês/dia/minutos/weekday) de um instante num fuso. */
export function zonedParts(date: Date, timeZone: string) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(p["year"]),
    month: Number(p["month"]),
    day: Number(p["day"]),
    hour: Number(p["hour"]) === 24 ? 0 : Number(p["hour"]),
    minute: Number(p["minute"]),
    weekday: weekdayMap[p["weekday"] as string] ?? 0,
  };
}

function timeToMinutes(t: string) {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
}

/* ------------------------------------------------------------------ */
/* Slots disponíveis                                                   */
/* ------------------------------------------------------------------ */

export type Slot = { start: string; end: string };

export async function computeSlots(calendarId: string, days = 21): Promise<Slot[]> {
  const { data: calendar } = await supabaseAdmin
    .from("calendars")
    .select("id, timezone, duration_minutes, min_notice_minutes, buffer_minutes, daily_limit, is_active")
    .eq("id", calendarId)
    .maybeSingle();
  if (!calendar || !calendar.is_active) return [];

  const [{ data: availability }, { data: blocks }, { data: appointments }] = await Promise.all([
    supabaseAdmin.from("calendar_availability").select("weekday, start_time, end_time").eq("calendar_id", calendarId),
    supabaseAdmin.from("calendar_blocks").select("starts_at, ends_at").eq("calendar_id", calendarId),
    supabaseAdmin
      .from("appointments")
      .select("starts_at, ends_at, status")
      .eq("calendar_id", calendarId)
      .gte("starts_at", new Date().toISOString())
      .neq("status", "cancelled"),
  ]);

  const tz = calendar.timezone;
  const step = calendar.duration_minutes + calendar.buffer_minutes;
  const now = Date.now();
  const earliest = now + calendar.min_notice_minutes * 60000;
  const busy = (appointments ?? []).map((a) => ({ s: new Date(a.starts_at).getTime(), e: new Date(a.ends_at).getTime() }));
  const blocked = (blocks ?? []).map((b) => ({ s: new Date(b.starts_at).getTime(), e: new Date(b.ends_at).getTime() }));

  const slots: Slot[] = [];
  for (let i = 0; i < days; i++) {
    const dayRef = new Date(now + i * 86400000);
    const { year, month, day, weekday } = zonedParts(dayRef, tz);
    const ranges = (availability ?? []).filter((a) => a.weekday === weekday);
    let usedToday = 0;
    for (const range of ranges) {
      const from = timeToMinutes(range.start_time as unknown as string);
      const to = timeToMinutes(range.end_time as unknown as string);
      for (let minutes = from; minutes + calendar.duration_minutes <= to; minutes += step) {
        if (usedToday >= calendar.daily_limit) break;
        const start = zonedToUtc(year, month, day, Math.floor(minutes / 60), minutes % 60, tz);
        const end = new Date(start.getTime() + calendar.duration_minutes * 60000);
        if (start.getTime() < earliest) continue;
        const overlaps = [...busy, ...blocked].some((b) => start.getTime() < b.e && end.getTime() > b.s);
        if (overlaps) {
          usedToday++;
          continue;
        }
        slots.push({ start: start.toISOString(), end: end.toISOString() });
        usedToday++;
      }
    }
  }
  return slots.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 300);
}

/* ------------------------------------------------------------------ */
/* Eventos e notificações                                              */
/* ------------------------------------------------------------------ */

export async function recordEvent(
  orgId: string,
  leadId: string | null,
  name: string,
  payload: Record<string, unknown> = {},
) {
  const eventId = `${name}-${leadId ?? "org"}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await supabaseAdmin.from("events").insert({
    organization_id: orgId,
    lead_id: leadId,
    name,
    platform: "internal",
    status: "sent",
    event_id: eventId,
    payload: payload as never,
  });

  const { data: integration } = await supabaseAdmin
    .from("integrations")
    .select("config, is_active")
    .eq("organization_id", orgId)
    .eq("provider", "meta")
    .maybeSingle();

  const config = (integration?.config ?? {}) as { pixel_id?: string; access_token?: string; test_event_code?: string; events?: string[] };
  if (!integration?.is_active || !config.pixel_id || !config.access_token) return;
  if (config.events && config.events.length && !config.events.includes(name)) return;

  let status = "sent";
  let error: string | null = null;
  try {
    const res = await fetch(`https://graph.facebook.com/v19.0/${config.pixel_id}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: config.access_token,
        test_event_code: config.test_event_code || undefined,
        data: [
          {
            event_name: name,
            event_time: Math.floor(Date.now() / 1000),
            event_id: eventId,
            action_source: "system_generated",
            custom_data: payload,
          },
        ],
      }),
    });
    if (!res.ok) {
      status = "failed";
      error = `Meta respondeu ${res.status}`;
    }
  } catch (e) {
    status = "failed";
    error = e instanceof Error ? e.message : "Falha ao enviar";
  }

  await supabaseAdmin.from("events").insert({
    organization_id: orgId,
    lead_id: leadId,
    name,
    platform: "meta",
    status,
    event_id: eventId,
    payload: payload as never,
    error,
  });
}

export async function notifyOrg(orgId: string, title: string, body: string, type: string, leadId: string | null) {
  const { data: members } = await supabaseAdmin.from("profiles").select("id").eq("organization_id", orgId);
  if (!members?.length) return;
  await supabaseAdmin.from("notifications").insert(
    members.map((m) => ({ organization_id: orgId, user_id: m.id, title, body, type, lead_id: leadId })),
  );
}

/* ------------------------------------------------------------------ */
/* Motor de automações                                                 */
/* ------------------------------------------------------------------ */

type Condition = { field: string; op: string; value: string };
type Action = { type: string; value?: string; minutes?: number };

function matches(lead: Record<string, any>, condition: Condition) {
  const raw = lead[condition.field];
  const target = condition.value;
  const num = Number(target);
  switch (condition.op) {
    case "eq":
      return String(raw ?? "") === target;
    case "neq":
      return String(raw ?? "") !== target;
    case "gt":
      return Number(raw ?? 0) > num;
    case "lt":
      return Number(raw ?? 0) < num;
    case "contains":
      return String(raw ?? "").toLowerCase().includes(target.toLowerCase());
    case "is_empty":
      return raw === null || raw === undefined || raw === "";
    default:
      return false;
  }
}

export async function runAutomations(orgId: string, leadId: string, triggerType: string, triggerValue?: string) {
  const { data: automations } = await supabaseAdmin
    .from("automations")
    .select("id, name, trigger_type, trigger_value, conditions, actions, is_active")
    .eq("organization_id", orgId)
    .eq("is_active", true)
    .eq("trigger_type", triggerType);
  if (!automations?.length) return;

  const { data: lead } = await supabaseAdmin.from("leads").select("*").eq("id", leadId).maybeSingle();
  if (!lead) return;

  for (const automation of automations) {
    if (automation.trigger_value && automation.trigger_value !== triggerValue) continue;
    const conditions = (automation.conditions ?? []) as Condition[];
    if (conditions.length && !conditions.every((c) => matches(lead, c))) continue;

    for (const action of (automation.actions ?? []) as Action[]) {
      if (action.type === "create_task") {
        await supabaseAdmin.from("tasks").insert({
          organization_id: orgId,
          lead_id: leadId,
          assigned_to: lead.owner_id,
          title: action.value ?? "Tarefa automática",
          type: "automation",
          due_at: new Date(Date.now() + (action.minutes ?? 60) * 60000).toISOString(),
        });
      } else if (action.type === "set_status") {
        await supabaseAdmin.from("leads").update({ status: action.value ?? "open" }).eq("id", leadId);
      } else if (action.type === "set_next_action") {
        await supabaseAdmin
          .from("leads")
          .update({
            next_action: action.value ?? null,
            next_action_at: new Date(Date.now() + (action.minutes ?? 60) * 60000).toISOString(),
          })
          .eq("id", leadId);
      } else if (action.type === "notify") {
        await notifyOrg(orgId, action.value ?? "Automação executada", `Lead ${lead.name}`, "automation", leadId);
      } else if (action.type === "send_event") {
        await recordEvent(orgId, leadId, action.value ?? "CustomEvent", { automation: automation.name });
      } else if (action.type === "webhook" && action.value) {
        try {
          await fetch(action.value, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ automation: automation.name, lead }),
          });
        } catch {
          /* webhook best-effort */
        }
      }
    }

    await supabaseAdmin.from("activities").insert({
      organization_id: orgId,
      lead_id: leadId,
      type: "automation",
      title: `Automação executada: ${automation.name}`,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

const STAGE_EVENT: Record<string, string> = {
  entrada: "Lead",
  qualificado: "QualifiedLead",
  agendado: "Schedule",
  confirmado: "MeetingConfirmed",
  reuniao_realizada: "MeetingCompleted",
  no_show: "NoShow",
  proposta: "Proposal",
  ganho: "Purchase",
};

export async function moveLeadToStageKey(orgId: string, leadId: string, stageKey: string, extra: Record<string, unknown> = {}) {
  const { data: stage } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id, name, key")
    .eq("organization_id", orgId)
    .eq("key", stageKey)
    .maybeSingle();
  if (!stage) return;

  const auto = stageAutomation(stage.key);
  await supabaseAdmin
    .from("leads")
    .update({
      stage_id: stage.id,
      next_action: auto?.nextAction ?? null,
      next_action_at: auto ? new Date(Date.now() + auto.dueInMinutes * 60000).toISOString() : null,
      ...extra,
    } as never)
    .eq("id", leadId);

  await supabaseAdmin.from("activities").insert({
    organization_id: orgId,
    lead_id: leadId,
    type: "stage_changed",
    title: `Etapa alterada para ${stage.name}`,
  });

  const eventName = STAGE_EVENT[stage.key];
  if (eventName) await recordEvent(orgId, leadId, eventName, { stage: stage.key });
  await runAutomations(orgId, leadId, "stage_entered", stage.key);
}

/* ------------------------------------------------------------------ */
/* Tarefas de reunião (D-1 / H-3 / H-30 ...)                           */
/* ------------------------------------------------------------------ */

export async function rebuildMeetingTasks(orgId: string, leadId: string, calendarId: string | null, startsAt: string) {
  // cancela lembretes pendentes antigos (nunca mexe em tarefas já concluídas)
  await supabaseAdmin
    .from("tasks")
    .update({ status: "cancelled" })
    .eq("lead_id", leadId)
    .eq("status", "pending")
    .in("type", ["reminder", "confirm"]);

  let rules: { offset_minutes: number; mode: string; message: string | null; is_active: boolean }[] = [];
  if (calendarId) {
    const { data } = await supabaseAdmin
      .from("reminder_rules")
      .select("offset_minutes, mode, message, is_active")
      .eq("calendar_id", calendarId)
      .eq("is_active", true);
    rules = data ?? [];
  }
  if (!rules.length) {
    rules = [
      { offset_minutes: 1440, mode: "task", message: "Confirmar reunião (D-1)", is_active: true },
      { offset_minutes: 180, mode: "task", message: "Enviar lembrete (H-3)", is_active: true },
      { offset_minutes: 30, mode: "task", message: "Enviar lembrete (H-30)", is_active: true },
    ];
  }

  const start = new Date(startsAt).getTime();
  const { data: lead } = await supabaseAdmin.from("leads").select("owner_id").eq("id", leadId).maybeSingle();

  const rows = rules
    .filter((r) => r.mode === "task")
    .map((r) => ({
      organization_id: orgId,
      lead_id: leadId,
      assigned_to: lead?.owner_id ?? null,
      title: r.message ?? `Lembrete ${r.offset_minutes} min antes`,
      type: r.offset_minutes >= 1440 ? "confirm" : "reminder",
      due_at: new Date(start - r.offset_minutes * 60000).toISOString(),
    }))
    .filter((row) => new Date(row.due_at).getTime() > Date.now() - 86400000);

  if (rows.length) await supabaseAdmin.from("tasks").insert(rows);
}

/* ------------------------------------------------------------------ */
/* Agendamento (uso público e interno)                                 */
/* ------------------------------------------------------------------ */

export async function bookAppointment(params: {
  calendarId: string;
  orgId: string;
  leadId: string;
  startsAt: string;
  notes?: string | null;
}) {
  const { data: calendar } = await supabaseAdmin
    .from("calendars")
    .select("duration_minutes, owner_id")
    .eq("id", params.calendarId)
    .maybeSingle();
  const duration = calendar?.duration_minutes ?? 45;
  const ends = new Date(new Date(params.startsAt).getTime() + duration * 60000).toISOString();

  const { data: appointment, error } = await supabaseAdmin
    .from("appointments")
    .insert({
      organization_id: params.orgId,
      calendar_id: params.calendarId,
      lead_id: params.leadId,
      owner_id: calendar?.owner_id ?? null,
      starts_at: params.startsAt,
      ends_at: ends,
      status: "scheduled",
      notes: params.notes ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  await moveLeadToStageKey(params.orgId, params.leadId, "agendado", {
    meeting_at: params.startsAt,
    scheduled_at: new Date().toISOString(),
  });
  await rebuildMeetingTasks(params.orgId, params.leadId, params.calendarId, params.startsAt);
  await supabaseAdmin.from("activities").insert({
    organization_id: params.orgId,
    lead_id: params.leadId,
    type: "appointment_created",
    title: "Reunião agendada",
    description: new Date(params.startsAt).toISOString(),
  });
  await notifyOrg(params.orgId, "Nova reunião agendada", new Date(params.startsAt).toISOString(), "appointment", params.leadId);

  const { triggerAutomation } = await import("@/lib/automation/engine.server");
  await triggerAutomation(params.orgId, "meeting_scheduled", { leadId: params.leadId, appointmentId: appointment.id });

  return appointment;
}

export async function findOrCreateLead(
  orgId: string,
  contact: { name: string; whatsapp?: string | null; email?: string | null; company?: string | null },
  tracking: Record<string, string> = {},
) {
  const filters: string[] = [];
  if (contact.whatsapp) filters.push(`whatsapp.eq.${contact.whatsapp}`);
  if (contact.email) filters.push(`email.eq.${contact.email}`);
  if (filters.length) {
    const { data: existing } = await supabaseAdmin
      .from("leads")
      .select("id")
      .eq("organization_id", orgId)
      .or(filters.join(","))
      .limit(1)
      .maybeSingle();
    if (existing) {
      await supabaseAdmin
        .from("leads")
        .update({ name: contact.name, company: contact.company ?? null })
        .eq("id", existing.id);
      return existing.id as string;
    }
  }

  const { data: pipeline } = await supabaseAdmin
    .from("pipelines")
    .select("id")
    .eq("organization_id", orgId)
    .eq("is_default", true)
    .maybeSingle();

  const { data: created, error } = await supabaseAdmin
    .from("leads")
    .insert({
      organization_id: orgId,
      pipeline_id: pipeline?.id ?? null,
      name: contact.name,
      company: contact.company ?? null,
      whatsapp: contact.whatsapp ?? null,
      email: contact.email ?? null,
      source: tracking["utm_source"] ?? "Agenda",
      utm_source: tracking["utm_source"] ?? null,
      utm_medium: tracking["utm_medium"] ?? null,
      utm_campaign: tracking["utm_campaign"] ?? null,
      utm_content: tracking["utm_content"] ?? null,
      utm_term: tracking["utm_term"] ?? null,
      gclid: tracking["gclid"] ?? null,
      fbclid: tracking["fbclid"] ?? null,
      ttclid: tracking["ttclid"] ?? null,
      referrer: tracking["referrer"] ?? null,
      landing_page: tracking["landing_page"] ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await recordEvent(orgId, created.id, "Lead", { source: "agenda" });
  return created.id as string;
}
