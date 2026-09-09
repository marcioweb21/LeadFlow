import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

/* ---------------- Automações ---------------- */

const conditionSchema = z.object({ field: z.string(), op: z.string(), value: z.string() });
const actionSchema = z.object({ type: z.string(), value: z.string().optional(), minutes: z.number().optional() });

export const listAutomations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("automations")
      .select("id, name, trigger_type, trigger_value, conditions, actions, is_active, created_at")
      .eq("organization_id", orgId)
      .order("created_at");
    return data ?? [];
  });

export const saveAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().min(2),
        triggerType: z.string().default("stage_entered"),
        triggerValue: z.string().nullable().optional(),
        conditions: z.array(conditionSchema).default([]),
        actions: z.array(actionSchema).default([]),
        isActive: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const payload = {
      organization_id: orgId,
      name: data.name,
      trigger_type: data.triggerType,
      trigger_value: data.triggerValue ?? null,
      conditions: data.conditions as never,
      actions: data.actions as never,
      is_active: data.isActive,
    };
    if (data.id) {
      const { error } = await supabase.from("automations").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: created, error } = await supabase.from("automations").insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    return created;
  });

export const deleteAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await context.supabase.from("automations").delete().eq("id", data.id);
    return { ok: true };
  });

/* ---------------- Eventos ---------------- */

export const listEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ limit: z.number().default(150) }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data: rows } = await context.supabase
      .from("events")
      .select("id, name, platform, status, event_id, error, created_at, lead_id, leads(name)")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    return rows ?? [];
  });

export const retryEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: event } = await supabase.from("events").select("id, name, lead_id, payload").eq("id", data.id).maybeSingle();
    if (!event) throw new Error("Evento não encontrado");
    const { recordEvent } = await import("@/lib/scheduling.server");
    await recordEvent(orgId, event.lead_id, event.name, (event.payload ?? {}) as Record<string, unknown>);
    await supabase.from("events").update({ status: "reprocessed" }).eq("id", data.id);
    return { ok: true };
  });

/* ---------------- Integrações ---------------- */

export const listIntegrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("integrations")
      .select("id, provider, config, is_active, updated_at")
      .eq("organization_id", orgId);
    return data ?? [];
  });

export const saveIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        provider: z.enum(["meta", "google", "tiktok", "webhook"]),
        config: z.record(z.string().max(500)).default({}),
        isActive: z.boolean().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores podem alterar integrações");
    const { error } = await supabase
      .from("integrations")
      .upsert(
        { organization_id: orgId, provider: data.provider, config: data.config as never, is_active: data.isActive },
        { onConflict: "organization_id,provider" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------- Notificações ---------------- */

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("notifications")
      .select("id, title, body, type, read_at, created_at, lead_id")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(40);
    return data ?? [];
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .is("read_at", null);
    return { ok: true };
  });

/* ---------------- Visão do negócio ---------------- */

export const getBusinessView = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ days: z.number().default(30) }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const now = Date.now();
    const from = new Date(now - data.days * 86400000);
    const prevFrom = new Date(now - 2 * data.days * 86400000);

    const [{ data: leads }, { data: appointments }, { data: stages }, { data: tasks }] = await Promise.all([
      supabase
        .from("leads")
        .select("id, name, source, score, classification, status, stage_id, deal_value, created_at, qualified_at, scheduled_at, next_action_at")
        .eq("organization_id", orgId)
        .gte("created_at", prevFrom.toISOString()),
      supabase
        .from("appointments")
        .select("id, status, starts_at, created_at")
        .eq("organization_id", orgId)
        .gte("created_at", prevFrom.toISOString()),
      supabase.from("pipeline_stages").select("id, key, name, position").eq("organization_id", orgId).order("position"),
      supabase.from("tasks").select("id, due_at, status").eq("organization_id", orgId).eq("status", "pending"),
    ]);

    const inCurrent = (iso: string | null) => !!iso && new Date(iso) >= from;
    const inPrevious = (iso: string | null) => !!iso && new Date(iso) >= prevFrom && new Date(iso) < from;

    const current = (leads ?? []).filter((l) => inCurrent(l.created_at));
    const previous = (leads ?? []).filter((l) => inPrevious(l.created_at));
    const apptCurrent = (appointments ?? []).filter((a) => inCurrent(a.created_at));
    const apptPrevious = (appointments ?? []).filter((a) => inPrevious(a.created_at));

    const stageKeyOf = (id: string | null) => (stages ?? []).find((s) => s.id === id)?.key ?? null;
    const won = (list: typeof current) => list.filter((l) => l.status === "won");
    const revenue = (list: typeof current) => list.reduce((sum, l) => sum + Number(l.deal_value ?? 0), 0);
    const qualified = (list: typeof current) => list.filter((l) => l.qualified_at || Number(l.score) >= 6);

    const completed = apptCurrent.filter((a) => a.status === "completed").length;
    const noShows = apptCurrent.filter((a) => a.status === "no_show").length;
    const confirmed = apptCurrent.filter((a) => a.status === "confirmed").length;
    const proposals = current.filter((l) => stageKeyOf(l.stage_id) === "proposta" || stageKeyOf(l.stage_id) === "negociacao").length;

    const pct = (value: number, total: number) => (total ? Math.round((value / total) * 1000) / 10 : 0);
    const delta = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 1000) / 10 : a ? 100 : 0);

    const seriesMap = new Map<string, { day: string; leads: number; agendamentos: number; receita: number }>();
    for (let i = data.days - 1; i >= 0; i--) {
      const key = new Date(now - i * 86400000).toISOString().slice(0, 10);
      seriesMap.set(key, { day: key.slice(8, 10) + "/" + key.slice(5, 7), leads: 0, agendamentos: 0, receita: 0 });
    }
    for (const lead of current) {
      const key = lead.created_at.slice(0, 10);
      const bucket = seriesMap.get(key);
      if (bucket) {
        bucket.leads += 1;
        if (lead.status === "won") bucket.receita += Number(lead.deal_value ?? 0);
      }
    }
    for (const appointment of apptCurrent) {
      const bucket = seriesMap.get(appointment.created_at.slice(0, 10));
      if (bucket) bucket.agendamentos += 1;
    }

    const sourceMap = new Map<string, number>();
    for (const lead of current) sourceMap.set(lead.source ?? "Direto", (sourceMap.get(lead.source ?? "Direto") ?? 0) + 1);

    const overdueTasks = (tasks ?? []).filter((t) => t.due_at !== null && new Date(t.due_at).getTime() < now).length;
    const withoutNextAction = current.filter((l) => !l.next_action_at && l.status === "open").length;
    const unconfirmed = apptCurrent.filter((a) => a.status === "scheduled" && new Date(a.starts_at).getTime() > now).length;

    const funnel = [
      { label: "Leads", value: current.length },
      { label: "Qualificados", value: qualified(current).length },
      { label: "Agendados", value: apptCurrent.length },
      { label: "Confirmados", value: confirmed },
      { label: "Reuniões realizadas", value: completed },
      { label: "Propostas", value: proposals },
      { label: "Clientes", value: won(current).length },
    ];

    return {
      cards: {
        leads: { value: current.length, delta: delta(current.length, previous.length) },
        qualified: { value: qualified(current).length, delta: delta(qualified(current).length, qualified(previous).length) },
        appointments: { value: apptCurrent.length, delta: delta(apptCurrent.length, apptPrevious.length) },
        completed: { value: completed, delta: 0 },
        noShows: { value: noShows, delta: 0 },
        proposals: { value: proposals, delta: 0 },
        won: { value: won(current).length, delta: delta(won(current).length, won(previous).length) },
        revenue: { value: revenue(won(current)), delta: delta(revenue(won(current)), revenue(won(previous))) },
      },
      rates: {
        scheduling: pct(apptCurrent.length, current.length),
        attendance: pct(completed, apptCurrent.length),
        closing: pct(won(current).length, completed),
      },
      funnel,
      series: [...seriesMap.values()],
      sources: [...sourceMap.entries()].map(([name, value]) => ({ name, value })),
      alerts: [
        withoutNextAction > 0 ? { level: "warn", text: `${withoutNextAction} leads estão sem próxima ação.` } : null,
        unconfirmed > 0 ? { level: "warn", text: `${unconfirmed} reuniões ainda não foram confirmadas.` } : null,
        overdueTasks > 0 ? { level: "warn", text: `${overdueTasks} tarefas estão atrasadas.` } : null,
        revenue(won(current)) > revenue(won(previous))
          ? { level: "ok", text: `Receita cresceu ${delta(revenue(won(current)), revenue(won(previous)))}% no período.` }
          : null,
      ].filter(Boolean),
    };
  });
