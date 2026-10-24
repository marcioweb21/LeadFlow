import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { classify, stageAutomation, stageForClassification } from "@/lib/pipeline-config";
import { z } from "zod";

/** Teto por requisição ao banco: a página pública nunca fica presa esperando indefinidamente. */
const PUBLIC_DB_TIMEOUT_MS = 8000;

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h, signal: init?.signal ?? AbortSignal.timeout(PUBLIC_DB_TIMEOUT_MS) });
      },
    },
  });
}

type PublicOption = { id: string; question_id: string; label: string; value: string; score: number; position: number };
type PublicQuestionRow = Record<string, unknown> & { id: string; position: number; quiz_options?: PublicOption[] | null };

/**
 * Dados públicos de um formulário publicado, usados em TODOS os formulários de todos os workspaces.
 *
 * Desempenho: antes eram até 5 idas sequenciais ao banco (quiz → agenda → perguntas → opções → pixel).
 * Agora são no máximo 2 "ondas":
 *   1) quiz + perguntas + opções em uma única consulta aninhada (mesmas regras de acesso público);
 *   2) Pixel e agenda em paralelo, ambos escopados pelo organization_id do próprio quiz.
 */
export const getPublicQuiz = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ slug: z.string().max(200) }).parse(input))
  .handler(async ({ data }) => {
    const supabase = publicClient();
    const { data: quiz, error } = await supabase
      .from("quizzes")
      .select(
        "id, name, description, slug, settings, score_ranges, organization_id, segment, pixel_mode, pixel_id, " +
          "quiz_questions(id, type, label, description, placeholder, field_key, required, position, config, logic, " +
          "quiz_options(id, question_id, label, value, score, position))",
      )
      .eq("slug", data.slug)
      .eq("status", "published")
      .order("position", { referencedTable: "quiz_questions" })
      .order("position", { referencedTable: "quiz_questions.quiz_options" })
      .maybeSingle();
    // Falha de rede/timeout vira erro explícito (tela de erro), nunca um formulário vazio ou de outro cliente.
    if (error) throw new Error("Não foi possível carregar este formulário.");
    if (!quiz) return null;

    const { quiz_questions: rawQuestions, ...quizRow } = quiz as unknown as Record<string, unknown> & {
      quiz_questions?: PublicQuestionRow[] | null;
      organization_id: string;
      settings: unknown;
      pixel_mode: string | null;
      pixel_id: string | null;
    };
    const orgId = quizRow.organization_id;

    const scheduling = ((quizRow.settings ?? {}) as { scheduling?: { enabled?: boolean; calendarId?: string; title?: string; subtitle?: string } })
      .scheduling;

    const loadCalendar = async (): Promise<{ slug: string; name: string; duration: number } | null> => {
      if (!scheduling?.enabled || !scheduling.calendarId) return null;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: cal } = await supabaseAdmin
        .from("calendars")
        .select("slug, name, duration_minutes, is_active")
        .eq("id", scheduling.calendarId)
        // Isolamento: a agenda precisa pertencer ao mesmo workspace do formulário.
        .eq("organization_id", orgId)
        .maybeSingle();
      return cal?.is_active ? { slug: cal.slug, name: cal.name, duration: cal.duration_minutes } : null;
    };

    const loadPixel = async () => {
      const { resolvePixelId } = await import("@/lib/meta.server");
      return resolvePixelId(orgId, { pixel_mode: quizRow.pixel_mode, pixel_id: quizRow.pixel_id });
    };

    const [schedulingCalendar, metaPixelId] = await Promise.all([loadCalendar(), loadPixel()]);

    const questions = (rawQuestions ?? [])
      .slice()
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map(({ quiz_options, ...q }) => ({
        ...q,
        options: (quiz_options ?? []).slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
      }));

    return {
      quiz: quizRow as any,
      metaPixelId,
      schedulingCalendar,
      schedulingTitle: scheduling?.title ?? "Escolha uma data e horário",
      schedulingSubtitle: scheduling?.subtitle ?? "Selecione o melhor momento para a sua reunião.",
      questions: questions as any[],
    };
  });

export type ScheduleRule = {
  enabled: boolean;
  minScore: number;
  blockedTitle: string;
  blockedMessage: string;
  altEnabled: boolean;
  altLabel: string;
  altUrl: string;
  thankYouScheduled: string;
};

/** Lê a regra de agendamento por pontuação salva nas configurações do quiz (desativada por padrão). */
export function readScheduleRule(settings: unknown): ScheduleRule {
  const raw = ((settings ?? {}) as Record<string, any>)["scheduleRule"] ?? {};
  return {
    enabled: Boolean(raw.enabled),
    minScore: Number.isFinite(Number(raw.minScore)) ? Number(raw.minScore) : 0,
    blockedTitle: raw.blockedTitle || "Seu perfil ainda não está qualificado para agendar uma reunião.",
    blockedMessage:
      raw.blockedMessage ||
      "Com base nas respostas fornecidas, neste momento seu perfil não atende aos critérios necessários para agendar uma reunião estratégica.",
    altEnabled: Boolean(raw.altEnabled),
    altLabel: raw.altLabel || "Falar com nossa equipe",
    altUrl: raw.altUrl || "",
    thankYouScheduled: raw.thankYouScheduled || "Você receberá lembretes antes do horário combinado.",
  };
}

export const submitQuiz = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        quizId: z.string().uuid(),
        answers: z.array(z.object({ questionId: z.string().uuid(), label: z.string(), value: z.any() })),
        contact: z.object({
          name: z.string().min(1).max(120),
          whatsapp: z.string().max(40).optional(),
          email: z.string().max(160).optional(),
          company: z.string().max(160).optional(),
          instagram: z.string().max(80).optional(),
        }),
        tracking: z.record(z.string().max(500)).default({}),
        eventId: z.string().max(120).optional(),
        sessionId: z.string().max(80).optional(),
        firstTouch: z.record(z.string().max(500)).default({}),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Onda 1: quiz + opções pontuáveis em uma única consulta (antes: 3 consultas sequenciais).
    const { data: quizRaw } = await supabaseAdmin
      .from("quizzes")
      .select(
        "id, name, organization_id, score_ranges, settings, status, segment, pixel_mode, pixel_id, " +
          "quiz_questions(id, quiz_options(question_id, value, score))",
      )
      .eq("id", data.quizId)
      .maybeSingle();
    const quiz = quizRaw as unknown as
      | {
          id: string;
          name: string | null;
          organization_id: string;
          score_ranges: unknown;
          settings: unknown;
          status: string;
          segment: string | null;
          pixel_mode: string | null;
          pixel_id: string | null;
          quiz_questions?: { id: string; quiz_options?: { question_id: string; value: string; score: number }[] | null }[] | null;
        }
      | null;
    if (!quiz || quiz.status !== "published") throw new Error("Quiz indisponível");
    const orgId = quiz.organization_id;

    // pontuação com base nas opções reais (nunca confiar no cliente)
    const options = (quiz.quiz_questions ?? []).flatMap((q) => q.quiz_options ?? []);

    let score = 0;
    for (const answer of data.answers) {
      const values = Array.isArray(answer.value) ? answer.value : [answer.value];
      for (const v of values) {
        const match = options.find((o) => o.question_id === answer.questionId && o.value === String(v));
        if (match) score += match.score;
      }
    }
    const ranges = (quiz.score_ranges as { label: string; min: number; max: number }[]) ?? [];
    const classification = classify(score, ranges);
    const stageKey = stageForClassification(classification);

    // Onda 2: pipeline, etapa e deduplicação são independentes → em paralelo (antes: 3 sequenciais).
    const filters: string[] = [];
    if (data.contact.whatsapp) filters.push(`whatsapp.eq.${data.contact.whatsapp}`);
    if (data.contact.email) filters.push(`email.eq.${data.contact.email}`);
    const [{ data: pipeline }, { data: stage }, existingRes] = await Promise.all([
      supabaseAdmin.from("pipelines").select("id").eq("organization_id", orgId).eq("is_default", true).maybeSingle(),
      supabaseAdmin.from("pipeline_stages").select("id").eq("organization_id", orgId).eq("key", stageKey).maybeSingle(),
      filters.length
        ? supabaseAdmin.from("leads").select("id").eq("organization_id", orgId).or(filters.join(",")).limit(1).maybeSingle()
        : Promise.resolve({ data: null as { id: string } | null }),
    ]);

    // deduplicação por whatsapp / e-mail (sempre dentro do mesmo workspace)
    let leadId: string | null = existingRes.data?.id ?? null;

    const auto = stageAutomation(stageKey);
    const nextActionAt = auto ? new Date(Date.now() + auto.dueInMinutes * 60000).toISOString() : null;
    const t = data.tracking;
    const leadPayload = {
      organization_id: orgId,
      pipeline_id: pipeline?.id ?? null,
      stage_id: stage?.id ?? null,
      quiz_id: quiz.id,
      name: data.contact.name,
      company: data.contact.company ?? null,
      whatsapp: data.contact.whatsapp ?? null,
      email: data.contact.email ?? null,
      instagram: data.contact.instagram ?? null,
      source: t["utm_source"] ?? "Quiz",
      score,
      classification,
      next_action: auto?.nextAction ?? null,
      next_action_at: nextActionAt,
      qualified_at: stageKey === "qualificado" ? new Date().toISOString() : null,
      utm_source: t["utm_source"] ?? null,
      utm_medium: t["utm_medium"] ?? null,
      utm_campaign: t["utm_campaign"] ?? null,
      utm_content: t["utm_content"] ?? null,
      utm_term: t["utm_term"] ?? null,
      gclid: t["gclid"] ?? null,
      fbclid: t["fbclid"] ?? null,
      ttclid: t["ttclid"] ?? null,
      referrer: t["referrer"] ?? null,
      landing_page: t["landing_page"] ?? null,
      segment: (quiz as any).segment ?? null,
      funnel_id: quiz.id,
      funnel_name: (quiz as any).name ?? null,
      pixel_id: (quiz as any).pixel_mode === "custom" ? ((quiz as any).pixel_id ?? null) : null,
      session_id: data.sessionId ?? null,
      first_touch_utm_source: data.firstTouch["first_touch_utm_source"] ?? t["utm_source"] ?? null,
      first_touch_utm_medium: data.firstTouch["first_touch_utm_medium"] ?? t["utm_medium"] ?? null,
      first_touch_utm_campaign: data.firstTouch["first_touch_utm_campaign"] ?? t["utm_campaign"] ?? null,
      first_touch_utm_content: data.firstTouch["first_touch_utm_content"] ?? t["utm_content"] ?? null,
      first_touch_utm_term: data.firstTouch["first_touch_utm_term"] ?? t["utm_term"] ?? null,
    };

    let isNewLead = false;
    if (leadId) {
      // Lead já existente: preserva a primeira origem registrada.
      const { first_touch_utm_source, first_touch_utm_medium, first_touch_utm_campaign, first_touch_utm_content, first_touch_utm_term, ...update } =
        leadPayload;
      await supabaseAdmin.from("leads").update(update as never).eq("id", leadId);
    } else {
      const { data: created, error } = await supabaseAdmin.from("leads").insert(leadPayload).select("id").single();
      if (error) throw new Error(error.message);
      leadId = created.id;
      isNewLead = true;
    }
    const savedLeadId: string = leadId!;

    // Regra de agendamento por pontuação (consome o score já calculado, sem alterá-lo).
    const rule = readScheduleRule(quiz.settings);
    const scheduleEligible = !rule.enabled || score >= rule.minScore;
    const eventId = data.eventId ?? null;

    /** Efeitos colaterais nunca derrubam o envio: o lead já está salvo. */
    const safe = (label: string, p: PromiseLike<unknown>) =>
      Promise.resolve(p).catch((err) => console.error(`[submitQuiz] ${label} falhou`, err));

    // Onda 3: tudo o que depende apenas do lead salvo roda em paralelo (antes: até 7 etapas sequenciais).
    const submissionPromise = supabaseAdmin
      .from("quiz_submissions")
      .insert({
        organization_id: orgId,
        quiz_id: quiz.id,
        lead_id: savedLeadId,
        answers: data.answers,
        score,
        classification,
        tracking: {
          ...t,
          schedule_eligible: String(scheduleEligible),
          schedule_minimum_required: String(rule.enabled ? rule.minScore : 0),
          schedule_rule_enabled: String(rule.enabled),
        },
      })
      .select("id")
      .single()
      .then((r) => r.data as { id: string } | null);

    const [submission] = await Promise.all([
      submissionPromise,
      // Aviso de lead novo — nunca deve derrubar o envio do formulário.
      isNewLead
        ? safe(
            "notificação",
            import("@/lib/notifications/service.server").then(({ notifySafe }) =>
              notifySafe({
                orgId,
                type: "new_lead",
                title: "Novo lead no funil",
                body: `${(leadPayload as { name?: string }).name ?? "Lead"} respondeu ${quiz.name ?? "um formulário"}.`,
                leadId: savedLeadId,
                entityType: "lead",
                entityId: savedLeadId,
                actionUrl: "/leads",
                actionLabel: "Ver lead",
                groupKey: "new_lead",
                dedupeKey: `new_lead:${savedLeadId}`,
                source: "quiz",
              }),
            ),
          )
        : Promise.resolve(),
      safe(
        "atividades",
        supabaseAdmin.from("activities").insert([
          { organization_id: orgId, lead_id: savedLeadId, type: "quiz_completed", title: "Quiz concluído", description: `Score ${score} — ${classification}` },
          { organization_id: orgId, lead_id: savedLeadId, type: "stage_changed", title: `Lead entrou na pipeline` },
          ...(rule.enabled
            ? [
                {
                  organization_id: orgId,
                  lead_id: savedLeadId,
                  type: "note",
                  title: scheduleEligible ? "Qualificado para agendar" : "Bloqueado para agendar",
                  description: `Score ${score} · mínimo exigido ${rule.minScore}`,
                },
              ]
            : []),
        ]),
      ),
      auto?.taskTitle
        ? safe(
            "tarefa",
            supabaseAdmin.from("tasks").insert({
              organization_id: orgId,
              lead_id: savedLeadId,
              title: auto.taskTitle,
              type: auto.taskType,
              due_at: nextActionAt!,
            }),
          )
        : Promise.resolve(),
      // Conversions API com o MESMO event_id usado pelo Pixel do navegador (deduplicação).
      eventId
        ? safe(
            "Conversions API",
            import("@/lib/meta.server").then(({ sendMetaCapiEvent }) =>
              sendMetaCapiEvent({
                orgId,
                eventName: "Lead",
                eventId,
                pixelId: quiz.pixel_mode === "custom" ? (quiz.pixel_id ?? null) : null,
                eventSourceUrl: t["landing_page"] ?? null,
                user: {
                  email: data.contact.email ?? null,
                  phone: data.contact.whatsapp ?? null,
                  name: data.contact.name,
                  fbp: t["fbp"] ?? null,
                  fbc: t["fbc"] ?? null,
                },
                custom: { content_name: "Quiz", score, classification },
              }),
            ),
          )
        : Promise.resolve(),
    ]);

    // Evento FormSubmit (analytics do formulário) — precisa do id da submissão.
    if (data.sessionId) {
      await safe(
        "FormSubmit",
        import("@/lib/form-analytics.server").then(({ recordFormEvents }) =>
          recordFormEvents([
            {
              organization_id: orgId,
              form_id: quiz.id,
              session_id: data.sessionId!,
              lead_id: savedLeadId,
              event_name: "FormSubmit",
              form_name: quiz.name ?? null,
              segment: quiz.segment ?? null,
              utm_source: t["utm_source"] ?? null,
              utm_medium: t["utm_medium"] ?? null,
              utm_campaign: t["utm_campaign"] ?? null,
              utm_content: t["utm_content"] ?? null,
              utm_term: t["utm_term"] ?? null,
              fbclid: t["fbclid"] ?? null,
              landing_page: t["landing_page"] ?? null,
              referrer: t["referrer"] ?? null,
              metadata: { score, classification, submission_id: submission?.id ?? null },
            },
          ]),
        ),
      );
    }

    const finalEventId = eventId ?? `lead-${submission?.id ?? savedLeadId}`;

    const settings = (quiz.settings ?? {}) as { resultTitle?: string; resultText?: string };
    return {
      ok: true,
      eventId: finalEventId,
      score,
      classification,
      submissionId: submission?.id ?? null,
      resultTitle: settings.resultTitle ?? "Obrigado!",
      resultText: settings.resultText ?? "Recebemos suas respostas. Em breve entraremos em contato.",
      scheduleEligible,
      scheduleRule: {
        enabled: rule.enabled,
        minScore: rule.minScore,
        blockedTitle: rule.blockedTitle,
        blockedMessage: rule.blockedMessage,
        altEnabled: rule.altEnabled,
        altLabel: rule.altLabel,
        altUrl: rule.altUrl,
        thankYouScheduled: rule.thankYouScheduled,
      },
    };
  });

/** Agenda um horário para o lead gerado pelo quiz (usa a submissão como referência). */
export const bookQuizSlot = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ submissionId: z.string().uuid(), calendarSlug: z.string().max(120), startsAt: z.string() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadCalendarBySlug, createAppointment } = await import("@/lib/booking.server");

    const { data: submission } = await supabaseAdmin
      .from("quiz_submissions")
      .select("id, lead_id, organization_id, quiz_id, score")
      .eq("id", data.submissionId)
      .maybeSingle();
    if (!submission?.lead_id) throw new Error("Sessão inválida. Refaça o formulário.");

    // Regra de pontuação validada no servidor — nunca confiar no frontend.
    if (submission.quiz_id) {
      const { data: quiz } = await supabaseAdmin.from("quizzes").select("settings").eq("id", submission.quiz_id).maybeSingle();
      const rule = readScheduleRule(quiz?.settings);
      if (rule.enabled && (submission.score ?? 0) < rule.minScore) {
        throw new Error("Seu perfil não atende aos critérios necessários para agendar uma reunião.");
      }
    }

    const calendar = await loadCalendarBySlug(data.calendarSlug);
    if (!calendar || !calendar.is_active || calendar.organization_id !== submission.organization_id) {
      throw new Error("Agenda indisponível");
    }

    // Motor v2: valida janela liberada, antecedência mínima, buffers, limites e bloqueios.
    const appointment = await createAppointment({
      calendar,
      leadId: submission.lead_id,
      startsAt: data.startsAt,
      source: "Formulário",
      quizId: submission.quiz_id ?? null,
    });
    return { ok: true, startsAt: appointment.starts_at };

  });
