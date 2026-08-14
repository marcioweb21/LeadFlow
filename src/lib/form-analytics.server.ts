/**
 * Analytics de formulários (quizzes).
 *
 * Toda a jornada anônima é registrada em `form_analytics_events`, sempre isolada por
 * `form_id` — os dados de um formulário nunca aparecem em outro. Os eventos são
 * deduplicados por (form_id, session_id, event_name, step_id) via índice único,
 * então reenvios do navegador não inflam os números.
 */

export type EventRow = {
  organization_id: string;
  form_id: string;
  session_id: string;
  lead_id?: string | null;
  event_name: string;
  form_name?: string | null;
  step_id?: string | null;
  step_number?: number | null;
  step_name?: string | null;
  segment?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
  fbclid?: string | null;
  landing_page?: string | null;
  referrer?: string | null;
  metadata?: Record<string, unknown>;
  occurred_at?: string;
};

/** Grava eventos ignorando duplicados (mesma sessão + mesmo evento + mesma etapa). */
export async function recordFormEvents(rows: EventRow[]) {
  if (!rows.length) return { inserted: 0 };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let inserted = 0;
  await Promise.all(
    rows.map(async (row) => {
      const { error } = await supabaseAdmin.from("form_analytics_events").insert(row as never);
      if (!error) inserted += 1;
      else if (!/duplicate key|23505/i.test(error.message)) throw new Error(error.message);
    }),
  );
  return { inserted };
}

type Ev = {
  session_id: string;
  lead_id: string | null;
  event_name: string;
  step_id: string | null;
  step_number: number | null;
  step_name: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  occurred_at: string;
};

const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);

function sessionsWith(events: Ev[], name: string) {
  return new Set(events.filter((e) => e.event_name === name).map((e) => e.session_id));
}

function kpis(events: Ev[]) {
  const views = sessionsWith(events, "FormView");
  const starts = sessionsWith(events, "FormStart");
  const submits = sessionsWith(events, "FormSubmit");
  const leads = new Set(events.filter((e) => e.event_name === "FormSubmit" && e.lead_id).map((e) => e.lead_id!));

  // Tempo médio: da primeira interação até o envio, apenas para sessões concluídas.
  const durations: number[] = [];
  for (const session of submits) {
    const list = events.filter((e) => e.session_id === session);
    const startAt = list
      .filter((e) => e.event_name === "FormStart" || e.event_name === "FormView")
      .map((e) => new Date(e.occurred_at).getTime())
      .sort((a, b) => a - b)[0];
    const endAt = list
      .filter((e) => e.event_name === "FormSubmit")
      .map((e) => new Date(e.occurred_at).getTime())
      .sort((a, b) => b - a)[0];
    if (startAt && endAt && endAt > startAt) durations.push((endAt - startAt) / 1000);
  }
  const avgSeconds = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;

  return {
    views: views.size,
    starts: starts.size,
    submits: submits.size,
    leads: leads.size,
    startRate: pct(starts.size, views.size),
    completionRate: pct(submits.size, views.size),
    abandonRate: views.size ? Math.round((100 - pct(submits.size, views.size)) * 10) / 10 : 0,
    avgSeconds,
  };
}

export async function getFormAnalytics(params: {
  supabase: any;
  orgId: string;
  formId: string;
  from: string;
  to: string;
  compare: boolean;
}) {
  const { supabase, formId, from, to } = params;
  const columns =
    "session_id, lead_id, event_name, step_id, step_number, step_name, utm_source, utm_medium, utm_campaign, utm_content, utm_term, occurred_at";

  const load = async (start: string, end: string): Promise<Ev[]> => {
    const { data, error } = await supabase
      .from("form_analytics_events")
      .select(columns)
      .eq("form_id", formId)
      .gte("occurred_at", start)
      .lte("occurred_at", end)
      .order("occurred_at")
      .limit(50000);
    if (error) throw new Error(error.message);
    return (data ?? []) as Ev[];
  };

  const events = await load(from, to);
  const current = kpis(events);

  let previous: ReturnType<typeof kpis> | null = null;
  if (params.compare) {
    const span = new Date(to).getTime() - new Date(from).getTime();
    const prevTo = new Date(new Date(from).getTime() - 1).toISOString();
    const prevFrom = new Date(new Date(from).getTime() - span).toISOString();
    previous = kpis(await load(prevFrom, prevTo));
  }

  // Etapas: sessões que viram e que concluíram cada etapa.
  const stepMap = new Map<number, { number: number; name: string; entered: Set<string>; completed: Set<string> }>();
  for (const e of events) {
    if (e.event_name !== "FormStepView" && e.event_name !== "FormStepComplete") continue;
    const n = e.step_number ?? 0;
    const entry = stepMap.get(n) ?? { number: n, name: e.step_name ?? `Etapa ${n}`, entered: new Set(), completed: new Set() };
    if (e.step_name) entry.name = e.step_name;
    if (e.event_name === "FormStepView") entry.entered.add(e.session_id);
    else entry.completed.add(e.session_id);
    stepMap.set(n, entry);
  }
  const steps = [...stepMap.values()]
    .sort((a, b) => a.number - b.number)
    .map((s) => {
      const entered = s.entered.size;
      const advanced = s.completed.size;
      const dropped = Math.max(0, entered - advanced);
      return { number: s.number, name: s.name, entered, advanced, dropped, dropRate: pct(dropped, entered) };
    });

  const funnel = [
    { label: "Visualizações", value: current.views },
    { label: "Inícios", value: current.starts },
    ...steps.map((s) => ({ label: `${s.number}. ${s.name}`, value: s.entered })),
    { label: "Envios", value: current.submits },
    { label: "Leads", value: current.leads },
  ].map((row) => ({ ...row, percent: pct(row.value, current.views || current.starts || 1) }));

  // Performance por origem (visitas × leads).
  const bucket = new Map<string, { visits: Set<string>; leads: Set<string> }>();
  const keyOf = (e: Ev) => (e.utm_source ?? "direto").toLowerCase();
  for (const e of events) {
    const entry = bucket.get(keyOf(e)) ?? { visits: new Set(), leads: new Set() };
    if (e.event_name === "FormView") entry.visits.add(e.session_id);
    if (e.event_name === "FormSubmit" && e.lead_id) entry.leads.add(e.lead_id);
    bucket.set(keyOf(e), entry);
  }
  const sources = [...bucket.entries()]
    .map(([name, v]) => ({ name, visits: v.visits.size, leads: v.leads.size, rate: pct(v.leads.size, v.visits.size) }))
    .sort((a, b) => b.leads - a.leads || b.visits - a.visits);

  const breakdown = (field: keyof Ev, label: string) => {
    const map = new Map<string, { visits: Set<string>; leads: Set<string> }>();
    for (const e of events) {
      const key = (e[field] as string | null) ?? "(não informado)";
      const entry = map.get(key) ?? { visits: new Set(), leads: new Set() };
      if (e.event_name === "FormView") entry.visits.add(e.session_id);
      if (e.event_name === "FormSubmit" && e.lead_id) entry.leads.add(e.lead_id);
      map.set(key, entry);
    }
    return {
      label,
      rows: [...map.entries()]
        .map(([name, v]) => ({ name, visits: v.visits.size, leads: v.leads.size, rate: pct(v.leads.size, v.visits.size) }))
        .sort((a, b) => b.leads - a.leads || b.visits - a.visits)
        .slice(0, 20),
    };
  };

  return {
    kpis: current,
    previous,
    funnel,
    steps,
    sources,
    breakdowns: [
      breakdown("utm_campaign", "Campanha"),
      breakdown("utm_medium", "Mídia"),
      breakdown("utm_content", "Conjunto/anúncio"),
      breakdown("utm_term", "Termo"),
    ],
  };
}
