import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireModule } from "@/lib/access-control";
import { DEFAULT_COLUMN_KEYS, type ClientField, type FieldConfig, type FieldType, type FieldValue, type ListColumn } from "@/lib/client-fields";

const FIELD_VALUE = z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()]);

/**
 * Campos, colunas e valores personalizados das listas do espaço do cliente.
 * Os campos pertencem ao cliente (reutilizáveis entre listas) e a configuração
 * de colunas pertence a cada lista. RLS garante o isolamento por workspace.
 */

type Supa = { from: (t: string) => any };
type Ctx = { supabase: Supa; userId: string };

const guard = requireModule("clients");

const FIELD_TYPE = z.enum([
  "text",
  "long_text",
  "number",
  "date",
  "select",
  "multi_select",
  "people",
  "email",
  "phone",
  "url",
  "file",
  "money",
  "checkbox",
  "progress",
  "rating",
  "formula",
  "relationship",
  "tasks",
  "location",
  "signature",
]);

async function orgIdOf(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Workspace não encontrado");
  return data.organization_id as string;
}

async function pipelineOf(supabase: Supa, pipelineId: string) {
  const { data } = await supabase.from("client_pipelines").select("id, client_id, organization_id").eq("id", pipelineId).maybeSingle();
  if (!data) throw new Error("Lista não encontrada");
  return data as { id: string; client_id: string; organization_id: string };
}

async function nextColumnPosition(supabase: Supa, pipelineId: string) {
  const { data } = await supabase
    .from("client_list_columns")
    .select("position")
    .eq("pipeline_id", pipelineId)
    .order("position", { ascending: false })
    .limit(1);
  return ((data?.[0]?.position as number | undefined) ?? -1) + 1;
}

/** Garante as colunas padrão na primeira abertura da lista. */
async function ensureDefaults(supabase: Supa, orgId: string, pipelineId: string, existing: number) {
  if (existing > 0) return;
  await supabase.from("client_list_columns").insert(
    DEFAULT_COLUMN_KEYS.map((key, index) => ({
      organization_id: orgId,
      pipeline_id: pipelineId,
      field_key: key,
      position: index,
      visible: true,
    })),
  );
}

export const getListConfig = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ pipelineId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const pipeline = await pipelineOf(supabase, data.pipelineId);

    const first = await supabase.from("client_list_columns").select("*").eq("pipeline_id", data.pipelineId).order("position");
    await ensureDefaults(supabase, orgId, data.pipelineId, (first.data ?? []).length);

    const [colsRes, fieldsRes, tasksRes] = await Promise.all([
      supabase.from("client_list_columns").select("*").eq("pipeline_id", data.pipelineId).order("position"),
      supabase.from("client_custom_fields").select("*").eq("client_id", pipeline.client_id).order("created_at"),
      supabase.from("client_tasks").select("id").eq("pipeline_id", data.pipelineId).is("archived_at", null),
    ]);

    const fields: ClientField[] = ((fieldsRes.data ?? []) as any[]).map((f) => ({
      id: f.id,
      name: f.name,
      type: f.type as FieldType,
      config: (f.config ?? {}) as FieldConfig,
    }));
    const fieldById = new Map(fields.map((f) => [f.id, f]));

    const columns: ListColumn[] = ((colsRes.data ?? []) as any[]).map((c) => {
      const field = c.custom_field_id ? fieldById.get(c.custom_field_id) : undefined;
      return {
        id: c.id,
        source: c.custom_field_id ? "custom" : "builtin",
        fieldKey: c.field_key ?? null,
        fieldId: c.custom_field_id ?? null,
        name: field?.name ?? c.field_key ?? "—",
        type: field?.type ?? "builtin",
        config: field?.config ?? {},
        position: c.position,
        visible: c.visible,
      };
    });

    const taskIds = ((tasksRes.data ?? []) as { id: string }[]).map((t) => t.id);
    const values: Record<string, Record<string, FieldValue>> = {};
    if (taskIds.length > 0) {
      const { data: rows } = await supabase.from("client_task_field_values").select("task_id, custom_field_id, value").in("task_id", taskIds);
      for (const row of (rows ?? []) as any[]) {
        values[row.task_id] = { ...(values[row.task_id] ?? {}), [row.custom_field_id]: row.value };
      }
    }

    return { clientId: pipeline.client_id, columns, fields, values };
  });

export const createCustomField = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        pipelineId: z.string().uuid(),
        name: z.string().min(1),
        type: FIELD_TYPE,
        config: z.record(z.string(), FIELD_VALUE).default({}),
        addToList: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const pipeline = await pipelineOf(supabase, data.pipelineId);

    const { data: field, error } = await supabase
      .from("client_custom_fields")
      .insert({
        organization_id: orgId,
        client_id: pipeline.client_id,
        name: data.name,
        type: data.type,
        config: data.config,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    if (data.addToList) {
      await supabase.from("client_list_columns").insert({
        organization_id: orgId,
        pipeline_id: data.pipelineId,
        custom_field_id: field.id,
        position: await nextColumnPosition(supabase, data.pipelineId),
        visible: true,
      });
    }
    return { id: field.id as string };
  });

export const updateCustomField = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        fieldId: z.string().uuid(),
        name: z.string().min(1).optional(),
        config: z.record(z.string(), FIELD_VALUE).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch["name"] = data.name;
    if (data.config !== undefined) patch["config"] = data.config;
    const { error } = await supabase.from("client_custom_fields").update(patch).eq("id", data.fieldId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteCustomField = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ fieldId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error, count } = await supabase.from("client_custom_fields").delete({ count: "exact" }).eq("id", data.fieldId);
    if (error) throw new Error(error.message);
    if (!count) throw new Error("Somente administradores podem excluir campos.");
    return { ok: true };
  });

export const addListColumn = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        pipelineId: z.string().uuid(),
        fieldKey: z.string().min(1).nullable().optional(),
        customFieldId: z.string().uuid().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    if (!data.fieldKey === !data.customFieldId) throw new Error("Informe um campo válido.");

    const { data: existing } = await supabase
      .from("client_list_columns")
      .select("id")
      .eq("pipeline_id", data.pipelineId)
      .eq(data.customFieldId ? "custom_field_id" : "field_key", data.customFieldId ?? data.fieldKey)
      .maybeSingle();
    if (existing) {
      await supabase.from("client_list_columns").update({ visible: true }).eq("id", existing.id);
      return { id: existing.id as string };
    }

    const { data: created, error } = await supabase
      .from("client_list_columns")
      .insert({
        organization_id: orgId,
        pipeline_id: data.pipelineId,
        field_key: data.customFieldId ? null : data.fieldKey,
        custom_field_id: data.customFieldId ?? null,
        position: await nextColumnPosition(supabase, data.pipelineId),
        visible: true,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: created.id as string };
  });

export const setColumnVisibility = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ columnId: z.string().uuid(), visible: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("client_list_columns").update({ visible: data.visible }).eq("id", data.columnId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeListColumn = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ columnId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("client_list_columns").delete().eq("id", data.columnId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reorderListColumns = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ ids: z.array(z.string().uuid()) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    for (const [index, id] of data.ids.entries()) {
      await supabase.from("client_list_columns").update({ position: index }).eq("id", id);
    }
    return { ok: true };
  });

export const setTaskFieldValue = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z.object({ taskId: z.string().uuid(), fieldId: z.string().uuid(), value: FIELD_VALUE }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("client_task_field_values").upsert(
      {
        organization_id: orgId,
        task_id: data.taskId,
        custom_field_id: data.fieldId,
        value: data.value ?? null,
        updated_by: userId,
      },
      { onConflict: "task_id,custom_field_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getTaskFieldValues = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ taskId: z.string().uuid(), pipelineId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const pipeline = await pipelineOf(supabase, data.pipelineId);
    const [fieldsRes, valuesRes] = await Promise.all([
      supabase.from("client_custom_fields").select("*").eq("client_id", pipeline.client_id).order("created_at"),
      supabase.from("client_task_field_values").select("custom_field_id, value").eq("task_id", data.taskId),
    ]);
    const values: Record<string, FieldValue> = {};
    for (const row of (valuesRes.data ?? []) as any[]) values[row.custom_field_id] = row.value;
    const fields: ClientField[] = ((fieldsRes.data ?? []) as any[]).map((f) => ({
      id: f.id,
      name: f.name,
      type: f.type as FieldType,
      config: (f.config ?? {}) as FieldConfig,
    }));
    return { fields, values };
  });
