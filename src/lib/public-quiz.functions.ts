import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { classify, stageAutomation, stageForClassification } from "@/lib/pipeline-config";
import { z } from "zod";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const getPublicQuiz = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ slug: z.string() }).parse(input))
  .handler(async ({ data }) => {
    const supabase = publicClient();
    const { data: quiz } = await supabase
      .from("quizzes")
      .select("id, name, description, slug, settings, score_ranges, organization_id, segment, pixel_mode, pixel_id")
      .eq("slug", data.slug)
      .eq("status", "published")
      .maybeSingle();
    if (!quiz) return null;

    const settings = (quiz.settings ?? {}) as {
      scheduling?: { enabled?: boolean; calendarId?: string; title?: string; subtitle?: string };
      tracking?: { meta?: { enabled?: boolean; events?: Record<string, boolean> } };
    };
    const scheduling = settings.scheduling;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Agendas ativas da organização: usadas pelos desfechos condicionais das opções.
    const { data: cals } = await supabaseAdmin
      .from("calendars")
      .select("id, slug, name, duration_minutes, is_active")
      .eq("organization_id", quiz.organization_id)
      .eq("is_active", true);
    const calendars = (cals ?? []).map((c) => ({ id: c.id, slug: c.slug, name: c.name, duration: c.duration_minutes }));

    let schedulingCalendar: { slug: string; name: string; duration: number } | null = null;
    if (scheduling?.enabled && scheduling.calendarId) {
      const cal = calendars.find((c) => c.id === scheduling.calendarId);
      if (cal) schedulingCalendar = { slug: cal.slug, name: cal.name, duration: cal.duration };
    }
    const { data: questions } = await supabase
      .from("quiz_questions")
      .select("id, type, label, description, placeholder, field_key, required, position, config, logic")
      .eq("quiz_id", quiz.id)
      .order("position");
    const ids = (questions ?? []).map((q: { id: string }) => q.id);
    const { data: options } = ids.length
      ? await supabase.from("quiz_options").select("id, question_id, label, value, score, position").in("question_id", ids).order("position")
      : { data: [] as any[] };

    // Tracking Meta: só existe quando o ativo foi explicitamente configurado para isso.
    const metaTracking = settings.tracking?.meta;
    const metaEnabled = Boolean(metaTracking?.enabled);
    let metaPixelId: string | null = null;
    if (metaEnabled) {
      const { resolvePixelId } = await import("@/lib/meta.server");
      metaPixelId = await resolvePixelId(quiz.organization_id as string, {
        pixel_mode: (quiz as any).pixel_mode,
        pixel_id: (quiz as any).pixel_id,
      });
    }

    return {
      quiz,
      metaPixelId,
      metaEvents: metaEnabled ? { PageView: true, ViewContent: true, Lead: true, Contact: false, ...(metaTracking?.events ?? {}) } : {},
      calendars,
      schedulingCalendar,
      schedulingTitle: scheduling?.title ?? "Escolha uma data e horário",
      schedulingSubtitle: scheduling?.subtitle ?? "Selecione o melhor momento para a sua reunião.",
      questions: (questions ?? []).map((q: any) => ({
        ...q,
        options: (options ?? []).filter((o: any) => o.question_id === q.id),
      })),
    };
  });


export const submitQuiz = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        quizId: z.string().uuid(),
        answers: z.array(z.object({ questionId: z.string().uuid().optional(), label: z.string(), value: z.any() })),
        // Nova camada (construtor de funil). Quando ausente, o comportamento é
        // exatamente o do quiz atual em produção.
        flow: z
          .object({
            answers: z.record(z.any()).default({}),
            tags: z.array(z.string().max(60)).default([]),
            classification: z.string().max(60).nullable().optional(),
            calendar: z.boolean().default(false),
          })
          .optional(),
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

    const { data: quiz } = await supabaseAdmin
      .from("quizzes")
      .select("id, name, organization_id, score_ranges, settings, status, segment, pixel_mode, pixel_id")
      .eq("id", data.quizId)
      .maybeSingle();
    if (!quiz || quiz.status !== "published") throw new Error("Quiz indisponível");
    const orgId = quiz.organization_id;

    // pontuação com base nas opções reais (nunca confiar no cliente)
    const { data: questions } = await supabaseAdmin.from("quiz_questions").select("id").eq("quiz_id", quiz.id);
    const questionIds = (questions ?? []).map((q) => q.id);
    const { data: options } = questionIds.length
      ? await supabaseAdmin.from("quiz_options").select("question_id, value, score").in("question_id", questionIds)
      : { data: [] as { question_id: string; value: string; score: number }[] };

    let score = 0;
    for (const answer of data.answers) {
      if (!answer.questionId) continue;
      const values = Array.isArray(answer.value) ? answer.value : [answer.value];
      for (const v of values) {
        const match = (options ?? []).find((o) => o.question_id === answer.questionId && o.value === String(v));
        if (match) score += match.score;
      }
    }

    // Pontuação do construtor visual: recalculada no servidor a partir da versão publicada.
    if (data.flow) {
      const { data: flowVersion } = await supabaseAdmin
        .from("quiz_flow_versions")
        .select("doc")
        .eq("quiz_id", quiz.id)
        .eq("status", "published")
        .maybeSingle();
      if (flowVersion?.doc) {
        const { computeScore } = await import("@/lib/flow/engine");
        score = computeScore(flowVersion.doc as never, data.flow.answers);
      }
    }
    const ranges = (quiz.score_ranges as { label: string; min: number; max: number }[]) ?? [];
    const classification = data.flow?.classification || classify(score, ranges);
    const stageKey = stageForClassification(classification);

    const { data: pipeline } = await supabaseAdmin
      .from("pipelines")
      .select("id")
      .eq("organization_id", orgId)
      .eq("is_default", true)
      .maybeSingle();
    const { data: stage } = await supabaseAdmin
      .from("pipeline_stages")
      .select("id")
      .eq("organization_id", orgId)
      .eq("key", stageKey)
      .maybeSingle();

    // deduplicação por whatsapp / e-mail
    let leadId: string | null = null;
    const filters: string[] = [];
    if (data.contact.whatsapp) filters.push(`whatsapp.eq.${data.contact.whatsapp}`);
    if (data.contact.email) filters.push(`email.eq.${data.contact.email}`);
    if (filters.length) {
      const { data: existing } = await supabaseAdmin
        .from("leads")
        .select("id")
        .eq("organization_id", orgId)
        .or(filters.join(","))
        .limit(1)
        .maybeSingle();
      leadId = existing?.id ?? null;
    }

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

    if (leadId) {
      // Lead já existente: preserva a primeira origem registrada.
      const { first_touch_utm_source, first_touch_utm_medium, first_touch_utm_campaign, first_touch_utm_content, first_touch_utm_term, ...update } =
        leadPayload;
      await supabaseAdmin.from("leads").update(update as never).eq("id", leadId);
    } else {
      const { data: created, error } = await supabaseAdmin.from("leads").insert(leadPayload).select("id").single();
      if (error) throw new Error(error.message);
      leadId = created.id;
    }

    const { data: submission } = await supabaseAdmin
      .from("quiz_submissions")
      .insert({
        organization_id: orgId,
        quiz_id: quiz.id,
        lead_id: leadId,
        answers: data.answers,
        score,
        classification,
        tracking: t,
      })
      .select("id")
      .single();

    const { triggerAutomation } = await import("@/lib/automation/engine.server");
    await triggerAutomation(orgId, "form_submitted", { leadId }).catch(() => null);
    await triggerAutomation(orgId, "lead_created", { leadId }).catch(() => null);

    await supabaseAdmin.from("activities").insert([
      { organization_id: orgId, lead_id: leadId, type: "quiz_completed", title: "Quiz concluído", description: `Score ${score} — ${classification}` },
      { organization_id: orgId, lead_id: leadId, type: "stage_changed", title: `Lead entrou na pipeline` },
    ]);

    if (auto?.taskTitle) {
      await supabaseAdmin.from("tasks").insert({
        organization_id: orgId,
        lead_id: leadId,
        title: auto.taskTitle,
        type: auto.taskType,
        due_at: nextActionAt!,
      });
    }

    // Evento FormSubmit (analytics do formulário) — jornada anônima + vínculo com o lead.
    if (data.sessionId) {
      const { recordFormEvents } = await import("@/lib/form-analytics.server");
      await recordFormEvents([
        {
          organization_id: orgId,
          form_id: quiz.id,
          session_id: data.sessionId,
          lead_id: leadId,
          event_name: "FormSubmit",
          form_name: (quiz as any).name ?? null,
          segment: (quiz as any).segment ?? null,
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
      ]);
    }

    // Conversions API com o MESMO event_id usado pelo Pixel do navegador (deduplicação).
    const eventId = data.eventId ?? `lead-${submission?.id ?? leadId}`;
    if (data.eventId) {
      const { sendMetaCapiEvent } = await import("@/lib/meta.server");
      await sendMetaCapiEvent({
        orgId,
        eventName: "Lead",
        eventId,
        pixelId: (quiz as any).pixel_mode === "custom" ? ((quiz as any).pixel_id ?? null) : null,
        eventSourceUrl: t["landing_page"] ?? null,
        user: {
          email: data.contact.email ?? null,
          phone: data.contact.whatsapp ?? null,
          name: data.contact.name,
          fbp: t["fbp"] ?? null,
          fbc: t["fbc"] ?? null,
        },
        custom: { content_name: "Quiz", score, classification },
      });
    }

    const settings = (quiz.settings ?? {}) as { resultTitle?: string; resultText?: string };
    return {
      ok: true,
      eventId,
      score,
      classification,
      submissionId: submission?.id ?? null,
      resultTitle: settings.resultTitle ?? "Obrigado!",
      resultText: settings.resultText ?? "Recebemos suas respostas. Em breve entraremos em contato.",
    };
  });

/** Agenda um horário para o lead gerado pelo quiz (usa a submissão como referência). */
export const bookQuizSlot = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ submissionId: z.string().uuid(), calendarSlug: z.string().max(120), startsAt: z.string() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { computeSlots, bookAppointment } = await import("@/lib/scheduling.server");

    const { data: submission } = await supabaseAdmin
      .from("quiz_submissions")
      .select("id, lead_id, organization_id")
      .eq("id", data.submissionId)
      .maybeSingle();
    if (!submission?.lead_id) throw new Error("Sessão inválida. Refaça o formulário.");

    const { data: calendar } = await supabaseAdmin
      .from("calendars")
      .select("id, organization_id, is_active")
      .eq("slug", data.calendarSlug)
      .maybeSingle();
    if (!calendar || !calendar.is_active || calendar.organization_id !== submission.organization_id) {
      throw new Error("Agenda indisponível");
    }

    const slots = await computeSlots(calendar.id, 30);
    if (!slots.some((s) => s.start === data.startsAt)) throw new Error("Horário indisponível. Escolha outro.");

    await bookAppointment({
      orgId: calendar.organization_id,
      calendarId: calendar.id,
      leadId: submission.lead_id,
      startsAt: data.startsAt,
    });
    return { ok: true, startsAt: data.startsAt };
  });
