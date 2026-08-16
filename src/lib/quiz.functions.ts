import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const questionSchema = z.object({
  id: z.string().optional(),
  type: z.string(),
  label: z.string().default(""),
  description: z.string().nullable().optional(),
  placeholder: z.string().nullable().optional(),
  field_key: z.string().nullable().optional(),
  required: z.boolean().default(false),
  position: z.number(),
  config: z.record(z.any()).default({}),
  logic: z.record(z.any()).default({ conditions: [], mode: "all" }),
  options: z
    .array(
      z.object({
        id: z.string().optional(),
        label: z.string(),
        value: z.string(),
        score: z.number().default(0),
        position: z.number(),
      }),
    )
    .default([]),
});

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

export const listQuizzes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("quizzes")
      .select("id, name, description, slug, status, is_demo, created_at")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false });
    return data ?? [];
  });

export const createQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().min(2) }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const slug =
      data.name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) +
      "-" +
      Math.random().toString(36).slice(2, 6);
    const { data: quiz, error } = await context.supabase
      .from("quizzes")
      .insert({ organization_id: orgId, name: data.name, slug })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return quiz;
  });

export const getQuiz = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: quiz } = await supabase
      .from("quizzes")
      .select("id, name, description, slug, status, score_ranges, settings, created_at, segment, pixel_mode, pixel_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!quiz) throw new Error("Quiz não encontrado");
    const { data: questions } = await supabase
      .from("quiz_questions")
      .select("id, type, label, description, placeholder, field_key, required, position, config, logic")
      .eq("quiz_id", data.id)
      .order("position");
    const ids = (questions ?? []).map((q) => q.id);
    const { data: options } = ids.length
      ? await supabase.from("quiz_options").select("id, question_id, label, value, score, position").in("question_id", ids).order("position")
      : { data: [] as any[] };
    const { count } = await supabase
      .from("quiz_submissions")
      .select("id", { count: "exact", head: true })
      .eq("quiz_id", data.id);
    return {
      quiz,
      submissions: count ?? 0,
      questions: (questions ?? []).map((q) => ({ ...q, options: (options ?? []).filter((o: any) => o.question_id === q.id) })),
    };
  });

export const saveQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        name: z.string().min(2),
        description: z.string().nullable().optional(),
        slug: z.string().min(2),
        settings: z.record(z.any()),
        segment: z.string().max(80).nullable().optional(),
        pixelMode: z.enum(["global", "custom"]).default("global"),
        pixelId: z.string().max(40).nullable().optional(),
        scoreRanges: z.array(z.object({ label: z.string(), min: z.number(), max: z.number() })),
        questions: z.array(questionSchema),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);

    const { error: quizError } = await supabase
      .from("quizzes")
      .update({
        name: data.name,
        description: data.description ?? null,
        slug: data.slug,
        settings: data.settings,
        score_ranges: data.scoreRanges,
        segment: data.segment || null,
        pixel_mode: data.pixelMode,
        pixel_id: data.pixelMode === "custom" ? (data.pixelId || null) : null,
      } as never)
      .eq("id", data.id);
    if (quizError) throw new Error(quizError.message);

    await supabase.from("quiz_questions").delete().eq("quiz_id", data.id);
    if (data.questions.length) {
      const { data: inserted, error } = await supabase
        .from("quiz_questions")
        .insert(
          data.questions.map((q) => ({
            organization_id: orgId,
            quiz_id: data.id,
            type: q.type,
            label: q.label,
            description: q.description ?? null,
            placeholder: q.placeholder ?? null,
            field_key: q.field_key ?? null,
            required: q.required,
            position: q.position,
            config: q.config,
            logic: q.logic,
          })),
        )
        .select("id, position");
      if (error) throw new Error(error.message);

      const optionRows = data.questions.flatMap((q) => {
        const questionId = inserted?.find((i) => i.position === q.position)?.id;
        if (!questionId) return [];
        return q.options.map((o) => ({
          organization_id: orgId,
          question_id: questionId,
          label: o.label,
          value: o.value || o.label,
          score: o.score,
          position: o.position,
        }));
      });
      if (optionRows.length) {
        const { error: optError } = await supabase.from("quiz_options").insert(optionRows);
        if (optError) throw new Error(optError.message);
      }
    }
    return { ok: true };
  });

export const setQuizStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), status: z.enum(["draft", "published"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("quizzes").update({ status: data.status }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("quizzes").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const duplicateQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: original } = await supabase.from("quizzes").select("*").eq("id", data.id).maybeSingle();
    if (!original) throw new Error("Quiz não encontrado");
    const { data: copy, error } = await supabase
      .from("quizzes")
      .insert({
        organization_id: orgId,
        name: `${original.name} (cópia)`,
        description: original.description,
        slug: `${original.slug}-${Math.random().toString(36).slice(2, 6)}`,
        score_ranges: original.score_ranges,
        settings: original.settings,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { data: questions } = await supabase.from("quiz_questions").select("*").eq("quiz_id", data.id).order("position");
    for (const q of questions ?? []) {
      const { data: nq } = await supabase
        .from("quiz_questions")
        .insert({
          organization_id: orgId,
          quiz_id: copy.id,
          type: q.type,
          label: q.label,
          description: q.description,
          placeholder: q.placeholder,
          field_key: q.field_key,
          required: q.required,
          position: q.position,
          config: q.config,
          logic: q.logic,
        })
        .select("id")
        .single();
      const { data: options } = await supabase.from("quiz_options").select("*").eq("question_id", q.id);
      if (nq && options?.length) {
        await supabase.from("quiz_options").insert(
          options.map((o) => ({
            organization_id: orgId,
            question_id: nq.id,
            label: o.label,
            value: o.value,
            score: o.score,
            position: o.position,
          })),
        );
      }
    }
    return copy;
  });

/** Segmentos da agência (usados para separar funis por nicho). */
export const listSegments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase.from("segments").select("id, name, slug").eq("organization_id", orgId).order("name");
    return data ?? [];
  });

export const createSegment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().min(2).max(80) }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const slug = data.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const { data: row, error } = await context.supabase
      .from("segments")
      .insert({ organization_id: orgId, name: data.name, slug })
      .select("id, name, slug")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const updateQuizMeta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        name: z.string().min(2),
        description: z.string().nullable().optional(),
        segment: z.string().max(80).nullable().optional(),
        pixelMode: z.enum(["global", "custom"]).default("global"),
        pixelId: z.string().max(40).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("quizzes")
      .update({
        name: data.name,
        description: data.description ?? null,
        segment: data.segment ?? null,
        pixel_mode: data.pixelMode,
        pixel_id: data.pixelId ?? null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
