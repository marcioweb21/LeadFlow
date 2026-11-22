import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { stageAutomation } from "@/lib/pipeline-config";
import { z } from "zod";

const LEAD_COLUMNS =
  "id, name, company, whatsapp, email, instagram, source, score, classification, status, stage_id, owner_id, quiz_id, next_action, next_action_at, meeting_at, scheduled_at, qualified_at, deal_value, loss_reason_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term, gclid, fbclid, ttclid, referrer, landing_page, is_demo, created_at";

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

export const listLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        search: z.string().optional(),
        stageId: z.string().optional(),
        ownerId: z.string().optional(),
        source: z.string().optional(),
        status: z.string().optional(),
        limit: z.number().int().min(1).max(500).default(200),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    let query = context.supabase
      .from("leads")
      .select(LEAD_COLUMNS)
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(data.limit);

    if (data.stageId) query = query.eq("stage_id", data.stageId);
    if (data.ownerId) query = query.eq("owner_id", data.ownerId);
    if (data.source) query = query.eq("source", data.source);
    if (data.status) query = query.eq("status", data.status);
    if (data.search) {
      // Remove caracteres que têm significado na sintaxe de filtro do PostgREST
      // (vírgula, parênteses, aspas, ponto) e os curingas do LIKE.
      const s = `%${data.search.replace(/[,()"'\\%_*.]/g, " ").trim()}%`;
      query = query.or(`name.ilike.${s},company.ilike.${s},email.ilike.${s},whatsapp.ilike.${s}`);
    }
    const { data: leads, error } = await query;
    if (error) throw new Error(error.message);
    const rows = leads ?? [];

    // Nome do responsável: buscado à parte para não depender de FK nomeada no PostgREST.
    const ownerIds = Array.from(new Set(rows.map((l: any) => l.owner_id).filter(Boolean)));
    let names = new Map<string, string>();
    if (ownerIds.length > 0) {
      const { data: profiles } = await context.supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", ownerIds);
      names = new Map((profiles ?? []).map((p: any) => [p.id as string, (p.full_name || p.email || "Sem nome") as string]));
    }

    return rows.map((l: any) => ({ ...l, owner_name: l.owner_id ? (names.get(l.owner_id) ?? null) : null }));
  });

export const getLead = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const [{ data: lead }, { data: activities }, { data: tasks }, { data: submissions }, { data: appointments }] = await Promise.all([
      supabase.from("leads").select(LEAD_COLUMNS).eq("id", data.id).maybeSingle(),
      supabase.from("activities").select("id, type, title, description, created_at").eq("lead_id", data.id).order("created_at", { ascending: false }),
      supabase.from("tasks").select("id, title, type, due_at, status, completed_at").eq("lead_id", data.id).order("due_at"),
      supabase.from("quiz_submissions").select("id, quiz_id, answers, score, classification, created_at").eq("lead_id", data.id).order("created_at", { ascending: false }),
      supabase
        .from("appointments")
        .select("id, starts_at, ends_at, status, timezone, owner_id, calendar_id, notes, reschedule_count")
        .eq("lead_id", data.id)
        .order("starts_at", { ascending: false }),
    ]);
    if (!lead) throw new Error("Lead não encontrado");

    // Responsável
    let owner: { id: string; full_name: string | null; email: string | null } | null = null;
    if (lead.owner_id) {
      const { data: p } = await supabase.from("profiles").select("id, full_name, email").eq("id", lead.owner_id).maybeSingle();
      owner = p ?? null;
    }

    // Respostas do quiz com pergunta/opção reais
    const quizIds = [...new Set((submissions ?? []).map((s) => s.quiz_id).filter(Boolean))] as string[];
    let quizzes: { id: string; name: string }[] = [];
    let questions: { id: string; quiz_id: string; label: string; position: number; type: string; field_key?: string | null }[] = [];
    let options: { question_id: string; value: string; label: string; score: number }[] = [];
    if (quizIds.length) {
      const [{ data: qz }, { data: qq }] = await Promise.all([
        supabase.from("quizzes").select("id, name").in("id", quizIds),
        supabase.from("quiz_questions").select("id, quiz_id, label, position, type, field_key").in("quiz_id", quizIds).order("position"),
      ]);
      quizzes = qz ?? [];
      questions = (qq ?? []) as typeof questions;
      const qIds = questions.map((q) => q.id);
      if (qIds.length) {
        const { data: op } = await supabase.from("quiz_options").select("question_id, value, label, score").in("question_id", qIds);
        options = (op ?? []) as typeof options;
      }
    }

    const labelFor = (questionId: string, value: unknown) => {
      const values = Array.isArray(value) ? value : [value];
      return values
        .map((v) => {
          const strV = v == null ? "" : String(v);
          const match = options.find((o) => o.question_id === questionId && o.value === strV);
          if (match) return match.label;
          return strV === "" ? null : strV;
        })
        .filter(Boolean)
        .join(", ");
    };

    const detailedSubmissions = (submissions ?? []).map((s) => {
      // answers can be stored as a JSON array or as a JSON string in some edge cases
      let parsed: unknown = s.answers;
      if (typeof parsed === "string") {
        try { parsed = JSON.parse(parsed); } catch { parsed = []; }
      }
      const raw = (Array.isArray(parsed) ? parsed : []) as { questionId?: string; label?: string; value?: unknown }[];
      const quizQuestions = questions.filter((q) => q.quiz_id === s.quiz_id && q.type !== "content");
      const answered = quizQuestions.map((q) => {
        const a = raw.find((r) => r.questionId === q.id);
        const questionText = q.label || raw.find((r) => r.questionId === q.id)?.label || q.field_key || "Pergunta";
        return { question: questionText, answer: a ? labelFor(q.id, a.value) : "", answered: a != null };
      });
      const answeredIds = new Set(quizQuestions.map((q) => q.id));
      const extras = raw
        .filter((r) => !answeredIds.has(r.questionId ?? ""))
        .map((r) => ({ question: r.label ?? "Resposta", answer: labelFor(String(r.questionId ?? ""), r.value), answered: true }));
      const maxScore = quizQuestions.reduce((sum, q) => {
        const best = options.filter((o) => o.question_id === q.id).reduce((m, o) => Math.max(m, o.score), 0);
        return sum + best;
      }, 0);
      return {
        id: s.id,
        quizName: quizzes.find((q) => q.id === s.quiz_id)?.name ?? "Formulário",
        score: s.score,
        maxScore,
        classification: s.classification,
        created_at: s.created_at,
        items: [...answered, ...extras],
      };
    });

    return {
      lead,
      owner,
      activities: activities ?? [],
      tasks: tasks ?? [],
      submissions: submissions ?? [],
      detailedSubmissions,
      appointments: appointments ?? [],
    };
  });

export const addLeadNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ leadId: z.string().uuid(), note: z.string().min(1).max(4000) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("activities").insert({
      organization_id: orgId,
      lead_id: data.leadId,
      actor_id: userId,
      type: "note",
      title: "Observação adicionada",
      description: data.note,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const moveLeadStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        leadId: z.string().uuid(),
        stageId: z.string().uuid(),
        dealValue: z.number().nullable().optional(),
        lossReasonId: z.string().uuid().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: stage } = await supabase
      .from("pipeline_stages")
      .select("id, key, name, stage_type")
      .eq("id", data.stageId)
      .maybeSingle();
    if (!stage) throw new Error("Etapa inválida");

    // Histórico: etapa anterior → nova etapa, com responsável e data/hora.
    const { data: leadBefore } = await supabase.from("leads").select("stage_id").eq("id", data.leadId).maybeSingle();
    const { data: previousStage } = leadBefore?.stage_id
      ? await supabase.from("pipeline_stages").select("key, name, stage_type").eq("id", leadBefore.stage_id).maybeSingle()
      : { data: null };
    if (leadBefore?.stage_id === stage.id) return { ok: true, unchanged: true };

    const auto = stageAutomation(stage.key);
    const patch: Record<string, unknown> = {
      stage_id: stage.id,
      next_action: auto?.nextAction ?? null,
      next_action_at: auto ? new Date(Date.now() + auto.dueInMinutes * 60000).toISOString() : null,
    };
    const isSaleStage = stage.stage_type === "venda";
    const wasSaleStage = previousStage?.stage_type === "venda";
    if (stage.key === "qualificado") patch["qualified_at"] = new Date().toISOString();
    if (stage.key === "agendado") patch["scheduled_at"] = new Date().toISOString();
    if (isSaleStage) {
      patch["status"] = "won";
      if (data.dealValue !== undefined && data.dealValue !== null) patch["deal_value"] = data.dealValue;
    } else if (stage.stage_type === "perdido" || stage.key === "perdido") {
      patch["status"] = "lost";
      patch["loss_reason_id"] = data.lossReasonId ?? null;
    } else {
      patch["status"] = "open";
    }

    const { error } = await supabase.from("leads").update(patch as never).eq("id", data.leadId);
    if (error) throw new Error(error.message);

    await supabase.from("activities").insert({
      organization_id: orgId,
      lead_id: data.leadId,
      actor_id: userId,
      type: "stage_changed",
      title: `${previousStage?.name ?? "Sem etapa"} → ${stage.name}`,
      description: JSON.stringify({
        from_stage: previousStage?.key ?? null,
        from_stage_name: previousStage?.name ?? null,
        to_stage: stage.key,
        to_stage_name: stage.name,
        changed_at: new Date().toISOString(),
        actor_id: userId,
      }),
    });

    if (auto?.taskTitle) {
      await supabase.from("tasks").update({ status: "cancelled" }).eq("lead_id", data.leadId).eq("status", "pending");
      await supabase.from("tasks").insert({
        organization_id: orgId,
        lead_id: data.leadId,
        assigned_to: userId,
        title: auto.taskTitle,
        type: auto.taskType,
        due_at: new Date(Date.now() + auto.dueInMinutes * 60000).toISOString(),
      });
    }

    // Venda: registra a conversão (Purchase + CAPI, deduplicado por conversion_id) ou reverte ao sair da etapa.
    if (isSaleStage) {
      const { registerSaleConversion } = await import("@/lib/conversions.server");
      await registerSaleConversion({
        supabase,
        orgId,
        leadId: data.leadId,
        stage: { id: stage.id, name: stage.name, stage_type: stage.stage_type },
        previousStageId: leadBefore?.stage_id ?? null,
        actorId: userId,
        dealValue: data.dealValue ?? null,
      }).catch(() => null);
    } else if (wasSaleStage) {
      const { revertSaleConversion } = await import("@/lib/conversions.server");
      await revertSaleConversion({
        supabase,
        orgId,
        leadId: data.leadId,
        newStageId: stage.id,
        newStageName: stage.name,
        previousStageName: previousStage?.name ?? null,
        actorId: userId,
        reason: `Lead movido para ${stage.name}`,
      }).catch(() => null);
    }

    // Conversões Meta: exclusivamente pela configuração da pipeline (⚙️), deduplicadas no backend.
    const { processMetaConversion } = await import("@/lib/meta-conversions.server");
    await processMetaConversion({
      orgId,
      leadId: data.leadId,
      stageId: stage.id,
      dealValue: data.dealValue ?? null,
    }).catch(() => null);

    const { runAutomations } = await import("@/lib/scheduling.server");
    await runAutomations(orgId, data.leadId, "stage_entered", stage.key);
    return { ok: true };
  });

export const updateLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        patch: z.object({
          name: z.string().optional(),
          company: z.string().nullable().optional(),
          whatsapp: z.string().nullable().optional(),
          email: z.string().nullable().optional(),
          instagram: z.string().nullable().optional(),
          owner_id: z.string().uuid().nullable().optional(),
          next_action: z.string().nullable().optional(),
          next_action_at: z.string().nullable().optional(),
          meeting_at: z.string().nullable().optional(),
          deal_value: z.number().nullable().optional(),
        }),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const clean = Object.fromEntries(Object.entries(data.patch).filter(([, v]) => v !== undefined));
    const { error } = await supabase.from("leads").update(clean as never).eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);

    // Valor da venda alterado: mantém a conversão já registrada em sincronia (sem novo Purchase).
    if (data.patch.deal_value !== undefined) {
      const { data: lead } = await supabase.from("leads").select("stage_id, status").eq("id", data.id).maybeSingle();
      const { data: stage } = lead?.stage_id
        ? await supabase.from("pipeline_stages").select("id, name, stage_type").eq("id", lead.stage_id).maybeSingle()
        : { data: null };
      if (stage?.stage_type === "venda") {
        const { registerSaleConversion } = await import("@/lib/conversions.server");
        await registerSaleConversion({
          supabase,
          orgId,
          leadId: data.id,
          stage,
          actorId: userId,
          dealValue: data.patch.deal_value ?? null,
        }).catch(() => null);
      }
    }

    await supabase.from("activities").insert({
      organization_id: orgId,
      lead_id: data.id,
      actor_id: userId,
      type: "lead_updated",
      title: data.patch.deal_value !== undefined ? "Valor da negociação atualizado" : "Lead atualizado",
    });
    return { ok: true };
  });

export const createLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        name: z.string().min(2),
        company: z.string().optional(),
        whatsapp: z.string().optional(),
        email: z.string().optional(),
        source: z.string().default("manual"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: pipeline } = await supabase.from("pipelines").select("id").eq("organization_id", orgId).eq("is_default", true).maybeSingle();
    const { data: stage } = await supabase.from("pipeline_stages").select("id").eq("organization_id", orgId).eq("key", "entrada").maybeSingle();
    const auto = stageAutomation("entrada")!;
    const { data: lead, error } = await supabase
      .from("leads")
      .insert({
        organization_id: orgId,
        pipeline_id: pipeline?.id ?? null,
        stage_id: stage?.id ?? null,
        owner_id: userId,
        name: data.name,
        company: data.company ?? null,
        whatsapp: data.whatsapp ?? null,
        email: data.email ?? null,
        source: data.source,
        next_action: auto.nextAction,
        next_action_at: new Date(Date.now() + auto.dueInMinutes * 60000).toISOString(),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await supabase.from("activities").insert({
      organization_id: orgId,
      lead_id: lead.id,
      actor_id: userId,
      type: "lead_created",
      title: "Lead criado manualmente",
    });
    await supabase.from("tasks").insert({
      organization_id: orgId,
      lead_id: lead.id,
      assigned_to: userId,
      title: auto.taskTitle!,
      type: auto.taskType,
      due_at: new Date(Date.now() + auto.dueInMinutes * 60000).toISOString(),
    });
    return lead;
  });

export const listTasks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ scope: z.string().default("open") }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    let query = context.supabase
      .from("tasks")
      .select("id, title, type, due_at, status, completed_at, assigned_to, lead_id, leads(id, name, company, meeting_at)")
      .eq("organization_id", orgId)
      .order("due_at")
      .limit(300);
    if (data.scope === "done") query = query.eq("status", "done");
    else if (data.scope === "mine") query = query.eq("status", "pending").eq("assigned_to", userId);
    else query = query.eq("status", "pending");
    const { data: tasks, error } = await query;
    if (error) throw new Error(error.message);
    return tasks ?? [];
  });

export const completeTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: task } = await supabase.from("tasks").select("lead_id, title").eq("id", data.id).maybeSingle();
    const { error } = await supabase
      .from("tasks")
      .update({ status: "done", completed_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    if (task?.lead_id) {
      await supabase.from("leads").update({ next_action: null, next_action_at: null }).eq("id", task.lead_id);
      await supabase.from("activities").insert({
        organization_id: orgId,
        lead_id: task.lead_id,
        actor_id: userId,
        type: "task_completed",
        title: `Ação concluída: ${task.title}`,
      });
    }
    return { ok: true };
  });

export const snoozeTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), hours: z.number().default(2) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const due = new Date(Date.now() + data.hours * 3600000).toISOString();
    const { data: task } = await supabase.from("tasks").select("lead_id").eq("id", data.id).maybeSingle();
    const { error } = await supabase.from("tasks").update({ due_at: due }).eq("id", data.id);
    if (error) throw new Error(error.message);
    if (task?.lead_id) await supabase.from("leads").update({ next_action_at: due }).eq("id", task.lead_id);
    return { ok: true };
  });

export const createTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        leadId: z.string().uuid(),
        title: z.string().min(2),
        dueAt: z.string(),
        type: z.string().default("task"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("tasks").insert({
      organization_id: orgId,
      lead_id: data.leadId,
      assigned_to: userId,
      title: data.title,
      type: data.type,
      due_at: data.dueAt,
    });
    if (error) throw new Error(error.message);
    await supabase.from("activities").insert({
      organization_id: orgId,
      lead_id: data.leadId,
      actor_id: userId,
      type: "task_created",
      title: `Tarefa criada: ${data.title}`,
    });
    return { ok: true };
  });

export const listLossReasons = createServerFn({ method: "GET" })

  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase.from("loss_reasons").select("id, name").eq("organization_id", orgId).order("name");
    return data ?? [];
  });

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ days: z.number().default(30) }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const now = new Date();
    const from = new Date(now.getTime() - data.days * 86400000);
    const prevFrom = new Date(from.getTime() - data.days * 86400000);

    const [{ data: leads }, { data: tasks }, { data: stages }] = await Promise.all([
      supabase
        .from("leads")
        .select("id, name, company, score, classification, status, stage_id, deal_value, next_action, next_action_at, meeting_at, scheduled_at, source, created_at")
        .eq("organization_id", orgId)
        .gte("created_at", prevFrom.toISOString()),
      supabase.from("tasks").select("id, title, due_at, status, lead_id").eq("organization_id", orgId).eq("status", "pending"),
      supabase.from("pipeline_stages").select("id, key, name, position").eq("organization_id", orgId).order("position"),
    ]);

    const stageKeyById = new Map((stages ?? []).map((s) => [s.id, s.key]));
    const all = leads ?? [];
    const inRange = all.filter((l) => new Date(l.created_at) >= from);
    const prevRange = all.filter((l) => new Date(l.created_at) < from);

    const summarize = (rows: typeof all) => {
      const qualified = rows.filter((l) => (l.score ?? 0) >= 6).length;
      const scheduled = rows.filter((l) => l.scheduled_at || ["agendado", "confirmado", "reuniao_realizada", "proposta", "negociacao", "ganho"].includes(stageKeyById.get(l.stage_id ?? "") ?? "")).length;
      const held = rows.filter((l) => ["reuniao_realizada", "proposta", "negociacao", "ganho"].includes(stageKeyById.get(l.stage_id ?? "") ?? "")).length;
      const noShow = rows.filter((l) => stageKeyById.get(l.stage_id ?? "") === "no_show").length;
      const proposals = rows.filter((l) => ["proposta", "negociacao", "ganho"].includes(stageKeyById.get(l.stage_id ?? "") ?? "")).length;
      const won = rows.filter((l) => l.status === "won").length;
      const revenue = rows.filter((l) => l.status === "won").reduce((sum, l) => sum + Number(l.deal_value ?? 0), 0);
      return { leads: rows.length, qualified, scheduled, held, noShow, proposals, won, revenue };
    };

    const current = summarize(inRange);
    const previous = summarize(prevRange);

    const byDay: Record<string, number> = {};
    for (let i = data.days - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000).toISOString().slice(0, 10);
      byDay[d] = 0;
    }
    inRange.forEach((l) => {
      const d = l.created_at.slice(0, 10);
      if (d in byDay) byDay[d] = (byDay[d] ?? 0) + 1;
    });

    const bySource: Record<string, number> = {};
    inRange.forEach((l) => {
      const key = l.source ?? "Outros";
      bySource[key] = (bySource[key] ?? 0) + 1;
    });

    const nowMs = now.getTime();
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const pending = tasks ?? [];
    const todayActivity = {
      overdue: pending.filter((t) => t.due_at !== null && new Date(t.due_at).getTime() < nowMs).length,
      now: pending.filter((t) => {
        if (!t.due_at) return false;
        const d = new Date(t.due_at).getTime();
        return d >= nowMs && d <= nowMs + 3600000;
      }).length,
      today: pending.filter((t) => {
        if (!t.due_at) return false;
        const d = new Date(t.due_at).getTime();
        return d > nowMs + 3600000 && d <= endOfDay.getTime();
      }).length,
      meetings: all.filter((l) => l.meeting_at && new Date(l.meeting_at) >= now && new Date(l.meeting_at) <= endOfDay).length,
    };

    const nextActions = all
      .filter((l) => l.next_action && l.next_action_at)
      .sort((a, b) => new Date(a.next_action_at!).getTime() - new Date(b.next_action_at!).getTime())
      .slice(0, 8);

    const funnel = [
      { label: "Leads", value: current.leads },
      { label: "Qualificados", value: current.qualified },
      { label: "Agendados", value: current.scheduled },
      { label: "Reuniões realizadas", value: current.held },
      { label: "Propostas", value: current.proposals },
      { label: "Clientes", value: current.won },
    ];

    return {
      current,
      previous,
      chart: Object.entries(byDay).map(([date, value]) => ({ date, value })),
      bySource: Object.entries(bySource).map(([name, value]) => ({ name, value })),
      todayActivity,
      nextActions,
      funnel,
      stages: stages ?? [],
    };
  });

/** Exclusão definitiva de lead — somente administradores. */
export const deleteLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores podem excluir leads");

    const { data: lead } = await supabase
      .from("leads")
      .select("id")
      .eq("id", data.id)
      .eq("organization_id", orgId)
      .maybeSingle();
    if (!lead) throw new Error("Lead não encontrado");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const scoped = (table: string) => supabaseAdmin.from(table as never).delete().eq("lead_id", data.id);
    await scoped("whatsapp_messages");
    await supabaseAdmin.from("whatsapp_conversations").update({ lead_id: null }).eq("lead_id", data.id);
    await supabaseAdmin.from("whatsapp_contacts").update({ lead_id: null }).eq("lead_id", data.id);
    await scoped("form_analytics_events");
    await scoped("quiz_submissions");
    await scoped("conversions");
    await scoped("proposals");
    await scoped("appointments");
    await scoped("notifications");
    await scoped("events");
    await scoped("tasks");
    await scoped("activities");

    const { error } = await supabaseAdmin.from("leads").delete().eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
