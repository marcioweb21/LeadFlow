import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { docFromQuestions, type FlowDoc } from "@/lib/flow/types";
import { validateFlow } from "@/lib/flow/engine";

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

const versionSelect = "id, version, status, label, doc, published_at, created_at, updated_at";

/**
 * Carrega (e cria, se necessário) o rascunho da nova camada de edição.
 * Nunca altera o quiz publicado — apenas lê as perguntas atuais para montar
 * o primeiro rascunho.
 */
export const ensureFlowWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ quizId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);

    const { data: quiz } = await supabase
      .from("quizzes")
      .select("id, name, slug, status, settings, description")
      .eq("id", data.quizId)
      .maybeSingle();
    if (!quiz) throw new Error("Formulário não encontrado");

    const { data: versions } = await supabase
      .from("quiz_flow_versions")
      .select(versionSelect)
      .eq("quiz_id", data.quizId)
      .order("version", { ascending: false });

    let list = versions ?? [];
    let draft = list.find((v: any) => v.status === "draft");
    const published = list.find((v: any) => v.status === "published") ?? null;

    if (!draft) {
      let doc: FlowDoc;
      if (published) doc = published.doc as unknown as FlowDoc;
      else {
        const { data: questions } = await supabase
          .from("quiz_questions")
          .select("id, type, label, description, placeholder, field_key, required, position, config")
          .eq("quiz_id", data.quizId)
          .order("position");
        const ids = (questions ?? []).map((q: any) => q.id);
        const { data: options } = ids.length
          ? await supabase.from("quiz_options").select("id, question_id, label, value, score, position").in("question_id", ids).order("position")
          : { data: [] as any[] };
        doc = docFromQuestions(
          (questions ?? []).map((q: any) => ({ ...q, options: (options ?? []).filter((o: any) => o.question_id === q.id) })),
          (quiz.settings ?? {}) as Record<string, unknown>,
        );
      }
      const nextVersion = (list[0]?.version ?? 0) + 1;
      const { data: created, error } = await supabase
        .from("quiz_flow_versions")
        .insert({
          organization_id: orgId,
          quiz_id: data.quizId,
          version: nextVersion,
          status: "draft",
          doc: doc as never,
          created_by: userId,
        })
        .select(versionSelect)
        .single();
      if (error) throw new Error(error.message);
      draft = created;
      list = [created, ...list];
    }

    return { quiz, draft, published, history: list };
  });

export const saveFlowDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ draftId: z.string().uuid(), doc: z.record(z.any()), label: z.string().max(120).nullable().optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("quiz_flow_versions")
      .update({ doc: data.doc as never, label: data.label ?? null })
      .eq("id", data.draftId)
      .eq("status", "draft");
    if (error) throw new Error(error.message);
    return { ok: true, savedAt: new Date().toISOString() };
  });

/**
 * Publica o rascunho: arquiva a versão publicada anterior (mantida no histórico),
 * marca o rascunho como publicado e abre um novo rascunho para edição.
 */
export const publishFlowDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ draftId: z.string().uuid(), doc: z.record(z.any()) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const doc = data.doc as unknown as FlowDoc;

    const issues = validateFlow(doc);
    const errors = issues.filter((i) => i.level === "error");
    if (errors.length) throw new Error(`Fluxo possui ${errors.length} problema(s) crítico(s) que precisam ser corrigidos antes da publicação.`);

    const { data: draft } = await supabase.from("quiz_flow_versions").select("id, quiz_id, version").eq("id", data.draftId).maybeSingle();
    if (!draft) throw new Error("Rascunho não encontrado");

    await supabase.from("quiz_flow_versions").update({ status: "archived" }).eq("quiz_id", draft.quiz_id).eq("status", "published");
    const { error } = await supabase
      .from("quiz_flow_versions")
      .update({ doc: doc as never, status: "published", published_at: new Date().toISOString() })
      .eq("id", draft.id);
    if (error) throw new Error(error.message);

    const { data: next } = await supabase
      .from("quiz_flow_versions")
      .insert({
        organization_id: orgId,
        quiz_id: draft.quiz_id,
        version: draft.version + 1,
        status: "draft",
        doc: doc as never,
        created_by: userId,
      })
      .select(versionSelect)
      .single();

    return { ok: true, publishedVersion: draft.version, draft: next };
  });

export const restoreFlowVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ versionId: z.string().uuid(), draftId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: source } = await supabase.from("quiz_flow_versions").select("doc").eq("id", data.versionId).maybeSingle();
    if (!source) throw new Error("Versão não encontrada");
    const { error } = await supabase.from("quiz_flow_versions").update({ doc: source.doc as never }).eq("id", data.draftId).eq("status", "draft");
    if (error) throw new Error(error.message);
    return { ok: true, doc: source.doc };
  });

/** Calendários ativos da organização, para os blocos de agendamento. */
export const listFlowCalendars = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("calendars")
      .select("id, name, slug, duration_minutes")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .order("name");
    return data ?? [];
  });
