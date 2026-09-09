import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireModule } from "@/lib/access-control";
import { PIPELINE_TEMPLATES, DEFAULT_CLIENT_TEMPLATE, type PipelineTemplateKey } from "@/lib/client-workspace";

/**
 * Ambiente operacional por cliente (carteira → esteiras → colunas → tarefas).
 *
 * Todas as leituras/escritas usam o client autenticado do contexto: o
 * isolamento por workspace e a regra de exclusão apenas para owner/admin vivem
 * nas policies de RLS. O frontend apenas esconde o que o banco já bloqueia.
 */

type Supa = { from: (t: string) => any; rpc: (f: string, a?: unknown) => any };
type Ctx = { supabase: Supa; userId: string };

const guard = requireModule("clients");

async function orgIdOf(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Workspace não encontrado");
  return data.organization_id as string;
}

async function canDelete(supabase: Supa, userId: string, orgId: string): Promise<boolean> {
  const { data } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("user_id", userId)
    .eq("organization_id", orgId)
    .eq("status", "active")
    .maybeSingle();
  return data?.role === "owner" || data?.role === "admin";
}

async function logActivity(supabase: Supa, orgId: string, clientId: string, userId: string, description: string) {
  await supabase.from("client_task_activity").insert({
    organization_id: orgId,
    client_id: clientId,
    user_id: userId,
    description,
  });
}

async function nextPosition(supabase: Supa, table: string, filter: Record<string, string>) {
  let query = supabase.from(table).select("position").order("position", { ascending: false }).limit(1);
  for (const [key, value] of Object.entries(filter)) query = query.eq(key, value);
  const { data } = await query;
  return ((data?.[0]?.position as number | undefined) ?? -1) + 1;
}

// ───────────────────────────── Carteira de clientes ─────────────────────────

export type ClientCard = {
  id: string;
  name: string;
  company: string | null;
  status: string;
  ownerId: string | null;
  ownerName: string | null;
  startedAt: string | null;
  archivedAt: string | null;
  tasks: number;
  overdue: number;
  creatives: number;
  copies: number;
  pending: number;
  nextDue: string | null;
  lastActivity: string | null;
};

export const listClientsBoard = createServerFn({ method: "GET" })
  .middleware([guard])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);

    const [clientsRes, tasksRes, pipelinesRes, profilesRes, activityRes] = await Promise.all([
      supabase.from("clients").select("id, name, company, status, owner_id, started_at, archived_at").eq("organization_id", orgId).order("name"),
      supabase
        .from("client_tasks")
        .select("id, client_id, pipeline_id, due_date, completed_at, archived_at")
        .eq("organization_id", orgId)
        .is("archived_at", null),
      supabase.from("client_pipelines").select("id, client_id, name").eq("organization_id", orgId).is("archived_at", null),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
      supabase.from("client_task_activity").select("client_id, created_at").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(500),
    ]);

    const profiles = (profilesRes.data ?? []) as { id: string; full_name: string | null; email: string | null }[];
    const nameOf = new Map(profiles.map((p) => [p.id, p.full_name ?? p.email ?? "—"]));
    const pipelineName = new Map(((pipelinesRes.data ?? []) as any[]).map((p) => [p.id, String(p.name).toLowerCase()]));
    const today = new Date().toISOString().slice(0, 10);

    const lastActivity = new Map<string, string>();
    for (const a of (activityRes.data ?? []) as any[]) {
      if (!lastActivity.has(a.client_id)) lastActivity.set(a.client_id, a.created_at);
    }

    const cards: ClientCard[] = ((clientsRes.data ?? []) as any[]).map((c) => {
      const tasks = ((tasksRes.data ?? []) as any[]).filter((t) => t.client_id === c.id);
      const open = tasks.filter((t) => !t.completed_at);
      const due = open.map((t) => t.due_date).filter(Boolean).sort() as string[];
      const inPipeline = (needle: string) =>
        open.filter((t) => (pipelineName.get(t.pipeline_id) ?? "").includes(needle)).length;
      return {
        id: c.id,
        name: c.name,
        company: c.company,
        status: c.status ?? "active",
        ownerId: c.owner_id,
        ownerName: c.owner_id ? nameOf.get(c.owner_id) ?? null : null,
        startedAt: c.started_at,
        archivedAt: c.archived_at,
        tasks: open.length,
        overdue: open.filter((t) => t.due_date && t.due_date < today).length,
        creatives: inPipeline("criativ"),
        copies: inPipeline("copy"),
        pending: open.filter((t) => !t.due_date).length,
        nextDue: due[0] ?? null,
        lastActivity: lastActivity.get(c.id) ?? null,
      } as unknown as ClientCard;
    });

    return {
      clients: cards,
      managers: profiles.map((p) => ({ id: p.id, name: p.full_name ?? p.email ?? "—" })),
      canDelete: await canDelete(supabase, userId, orgId),
    };
  });

export const createClientAccount = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        name: z.string().min(1),
        company: z.string().optional(),
        email: z.string().optional(),
        phone: z.string().optional(),
        status: z.string().default("active"),
        ownerId: z.string().uuid().nullable().optional(),
        startedAt: z.string().optional(),
        applyTemplate: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);

    const { data: client, error } = await supabase
      .from("clients")
      .insert({
        organization_id: orgId,
        name: data.name,
        company: data.company || null,
        email: data.email || null,
        phone: data.phone || null,
        status: data.status,
        owner_id: data.ownerId ?? userId,
        started_at: data.startedAt ? new Date(data.startedAt).toISOString() : new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    if (data.applyTemplate) {
      for (const [index, key] of DEFAULT_CLIENT_TEMPLATE.entries()) {
        await createPipelineInternal(supabase, orgId, userId, client.id, key, index);
      }
    }
    await logActivity(supabase, orgId, client.id, userId, `criou o cliente "${data.name}"`);
    return { id: client.id as string };
  });

export const updateClientAccount = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        clientId: z.string().uuid(),
        patch: z.object({
          name: z.string().optional(),
          company: z.string().nullable().optional(),
          status: z.string().optional(),
          owner_id: z.string().uuid().nullable().optional(),
          archived_at: z.string().nullable().optional(),
        }),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("clients").update(data.patch).eq("id", data.clientId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteClientAccount = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ clientId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error, count } = await supabase.from("clients").delete({ count: "exact" }).eq("id", data.clientId);
    if (error) throw new Error(error.message);
    if (!count) throw new Error("Somente administradores podem excluir clientes.");
    return { ok: true };
  });

// ───────────────────────────── Workspace do cliente ─────────────────────────

export const getClientWorkspace = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ clientId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);

    const [clientRes, pipelinesRes, tasksRes, activityRes, profilesRes, columnsRes] = await Promise.all([
      supabase.from("clients").select("*").eq("id", data.clientId).maybeSingle(),
      supabase.from("client_pipelines").select("*").eq("client_id", data.clientId).order("position"),
      supabase.from("client_tasks").select("*").eq("client_id", data.clientId),
      supabase
        .from("client_task_activity")
        .select("id, description, created_at, user_id")
        .eq("client_id", data.clientId)
        .order("created_at", { ascending: false })
        .limit(25),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
      supabase.from("client_pipeline_columns").select("id, pipeline_id, name, position").eq("organization_id", orgId).order("position"),
    ]);

    if (!clientRes.data) throw new Error("Cliente não encontrado");

    const profiles = (profilesRes.data ?? []) as { id: string; full_name: string | null; email: string | null }[];
    const nameOf = new Map(profiles.map((p) => [p.id, p.full_name ?? p.email ?? "—"]));
    const allTasks = (tasksRes.data ?? []) as any[];
    const tasks = allTasks.filter((t) => !t.archived_at);
    const pipelines = ((pipelinesRes.data ?? []) as any[]).filter((p) => !p.archived_at);
    const today = new Date().toISOString().slice(0, 10);
    const lower = (id: string) => String(pipelines.find((p) => p.id === id)?.name ?? "").toLowerCase();

    const columns = (columnsRes.data ?? []) as any[];
    const firstColumnOf = new Map<string, string>();
    for (const c of columns) if (!firstColumnOf.has(c.pipeline_id)) firstColumnOf.set(c.pipeline_id, c.id);
    const columnNameOf = new Map(columns.map((c) => [c.id, c.name as string]));

    return {
      client: clientRes.data,
      canDelete: await canDelete(supabase, userId, orgId),
      members: profiles.map((p) => ({ id: p.id, name: p.full_name ?? p.email ?? "—" })),
      ownerName: clientRes.data.owner_id ? nameOf.get(clientRes.data.owner_id) ?? null : null,
      pipelines: pipelines.map((p) => {
        const list = tasks.filter((t) => t.pipeline_id === p.id && !t.completed_at);
        const last = tasks
          .filter((t) => t.pipeline_id === p.id)
          .map((t) => t.updated_at as string)
          .sort()
          .pop();
        return {
          id: p.id,
          name: p.name,
          description: p.description,
          icon: p.icon,
          color: p.color ?? "#6366f1",
          viewMode: p.view_mode,
          tasks: list.length,
          overdue: list.filter((t) => t.due_date && t.due_date < today).length,
          lastActivity: last ?? null,
        };
      }),
      archivedPipelines: ((pipelinesRes.data ?? []) as any[])
        .filter((p) => p.archived_at)
        .map((p) => ({ id: p.id, name: p.name, icon: p.icon })),
      stats: {
        lists: pipelines.length,
        total: tasks.length,
        open: tasks.filter((t) => !t.completed_at).length,
        overdue: tasks.filter((t) => !t.completed_at && t.due_date && t.due_date < today).length,
        inProgress: tasks.filter((t) => !t.completed_at && t.column_id !== firstColumnOf.get(t.pipeline_id)).length,
        creatives: tasks.filter((t) => !t.completed_at && lower(t.pipeline_id).includes("criativ")).length,
        copies: tasks.filter((t) => !t.completed_at && lower(t.pipeline_id).includes("copy")).length,
        pending: tasks.filter((t) => !t.completed_at && !t.due_date).length,
        upcoming: tasks.filter((t) => !t.completed_at && t.due_date && t.due_date >= today).length,
        done: tasks.filter((t) => t.completed_at).length,
      },
      upcoming: tasks
        .filter((t) => !t.completed_at && t.due_date)
        .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
        .slice(0, 8)
        .map((t) => ({
          id: t.id,
          title: t.title,
          dueDate: t.due_date,
          pipelineId: t.pipeline_id,
          pipelineName: pipelines.find((p) => p.id === t.pipeline_id)?.name ?? "—",
        })),
      activity: ((activityRes.data ?? []) as any[]).map((a) => ({
        id: a.id,
        description: a.description,
        createdAt: a.created_at,
        userName: a.user_id ? nameOf.get(a.user_id) ?? "Alguém" : "Sistema",
      })),
      tasks: tasks.map((t) => ({
        id: t.id,
        title: t.title,
        pipelineId: t.pipeline_id,
        columnId: t.column_id,
        columnName: columnNameOf.get(t.column_id) ?? "—",
        priority: t.priority,
        dueDate: t.due_date,
        assigneeId: t.assignee_id,
        assigneeName: t.assignee_id ? nameOf.get(t.assignee_id) ?? null : null,
        labels: t.labels ?? [],
        completedAt: t.completed_at,
      })),
      archivedTasks: allTasks
        .filter((t) => t.archived_at)
        .map((t) => ({ id: t.id, title: t.title, pipelineId: t.pipeline_id })),
    };
  });

// ───────────────────────────── Esteiras ─────────────────────────────────────

async function createPipelineInternal(
  supabase: Supa,
  orgId: string,
  userId: string,
  clientId: string,
  template: PipelineTemplateKey,
  position: number,
  override?: {
    name?: string | undefined;
    description?: string | undefined;
    icon?: string | undefined;
    viewMode?: string | undefined;
    color?: string | undefined;
  },
) {
  const tpl = PIPELINE_TEMPLATES.find((t) => t.key === template) ?? PIPELINE_TEMPLATES[0]!;
  const { data: pipeline, error } = await supabase
    .from("client_pipelines")
    .insert({
      organization_id: orgId,
      client_id: clientId,
      name: override?.name?.trim() || tpl.label,
      description: override?.description ?? null,
      icon: override?.icon ?? tpl.icon,
      color: override?.color ?? "#6366f1",
      view_mode: override?.viewMode ?? "kanban",
      position,
      created_by: userId,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const columns = tpl.columns.map((name, index) => ({
    organization_id: orgId,
    pipeline_id: pipeline.id,
    name,
    position: index,
  }));
  const { error: colError } = await supabase.from("client_pipeline_columns").insert(columns);
  if (colError) throw new Error(colError.message);
  return pipeline.id as string;
}

export const createPipeline = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        clientId: z.string().uuid(),
        name: z.string().optional(),
        description: z.string().optional(),
        icon: z.string().optional(),
        color: z.string().optional(),
        viewMode: z.enum(["kanban", "list"]).default("kanban"),
        template: z.string().default("blank"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const position = await nextPosition(supabase, "client_pipelines", { client_id: data.clientId });
    const id = await createPipelineInternal(
      supabase,
      orgId,
      userId,
      data.clientId,
      data.template as PipelineTemplateKey,
      position,
      { name: data.name, description: data.description, icon: data.icon, viewMode: data.viewMode, color: data.color },
    );
    await logActivity(supabase, orgId, data.clientId, userId, `criou a lista "${data.name || data.template}"`);
    return { id };
  });

/** Reordena as listas de um cliente conforme a ordem enviada pelo drag and drop. */
export const reorderPipelines = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ ids: z.array(z.string().uuid()) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    for (const [index, id] of data.ids.entries()) {
      await supabase.from("client_pipelines").update({ position: index }).eq("id", id);
    }
    return { ok: true };
  });

/**
 * Transfere a MESMA tarefa para outra lista do mesmo cliente.
 * Apenas o relacionamento (pipeline_id/column_id) muda — nada é duplicado.
 */
export const moveTaskToList = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ taskId: z.string().uuid(), pipelineId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);

    const { data: task } = await supabase
      .from("client_tasks")
      .select("id, title, client_id, pipeline_id")
      .eq("id", data.taskId)
      .maybeSingle();
    if (!task) throw new Error("Tarefa não encontrada");
    if (task.pipeline_id === data.pipelineId) return { ok: true };

    const { data: target } = await supabase
      .from("client_pipelines")
      .select("id, name, client_id")
      .eq("id", data.pipelineId)
      .maybeSingle();
    if (!target || target.client_id !== task.client_id) throw new Error("Lista inválida para este cliente");

    const { data: columns } = await supabase
      .from("client_pipeline_columns")
      .select("id")
      .eq("pipeline_id", data.pipelineId)
      .is("archived_at", null)
      .order("position")
      .limit(1);
    const columnId = (columns ?? [])[0]?.id as string | undefined;
    if (!columnId) throw new Error("A lista de destino não possui colunas.");

    const position = await nextPosition(supabase, "client_tasks", { column_id: columnId });
    const { error } = await supabase
      .from("client_tasks")
      .update({ pipeline_id: data.pipelineId, column_id: columnId, position })
      .eq("id", data.taskId);
    if (error) throw new Error(error.message);

    const { data: origin } = await supabase.from("client_pipelines").select("name").eq("id", task.pipeline_id).maybeSingle();
    await logActivity(
      supabase,
      orgId,
      task.client_id,
      userId,
      `moveu "${task.title}" de ${origin?.name ?? "—"} para ${target.name}`,
    );
    return { ok: true };
  });

export const updatePipeline = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        pipelineId: z.string().uuid(),
        patch: z.object({
          name: z.string().optional(),
          description: z.string().nullable().optional(),
          icon: z.string().optional(),
          color: z.string().optional(),
          view_mode: z.enum(["kanban", "list"]).optional(),
          archived_at: z.string().nullable().optional(),
          position: z.number().optional(),
        }),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("client_pipelines").update(data.patch).eq("id", data.pipelineId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deletePipeline = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ pipelineId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error, count } = await supabase.from("client_pipelines").delete({ count: "exact" }).eq("id", data.pipelineId);
    if (error) throw new Error(error.message);
    if (!count) throw new Error("Somente administradores podem excluir esteiras.");
    return { ok: true };
  });

export const duplicatePipeline = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ pipelineId: z.string().uuid(), withTasks: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);

    const { data: source } = await supabase.from("client_pipelines").select("*").eq("id", data.pipelineId).maybeSingle();
    if (!source) throw new Error("Esteira não encontrada");

    const position = await nextPosition(supabase, "client_pipelines", { client_id: source.client_id });
    const { data: copy, error } = await supabase
      .from("client_pipelines")
      .insert({
        organization_id: orgId,
        client_id: source.client_id,
        name: `${source.name} (cópia)`,
        description: source.description,
        icon: source.icon,
        view_mode: source.view_mode,
        position,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { data: columns } = await supabase
      .from("client_pipeline_columns")
      .select("*")
      .eq("pipeline_id", data.pipelineId)
      .order("position");

    const map = new Map<string, string>();
    for (const col of (columns ?? []) as any[]) {
      const { data: newCol } = await supabase
        .from("client_pipeline_columns")
        .insert({
          organization_id: orgId,
          pipeline_id: copy.id,
          name: col.name,
          color: col.color,
          position: col.position,
          archived_at: col.archived_at,
        })
        .select("id")
        .single();
      map.set(col.id, newCol.id);
    }

    // Configuração de colunas/campos da lista (os campos são do cliente e são reaproveitados)
    const { data: listColumns } = await supabase
      .from("client_list_columns")
      .select("field_key, custom_field_id, position, visible")
      .eq("pipeline_id", data.pipelineId)
      .order("position");
    if ((listColumns ?? []).length > 0) {
      await supabase.from("client_list_columns").insert(
        ((listColumns ?? []) as any[]).map((c) => ({
          organization_id: orgId,
          pipeline_id: copy.id,
          field_key: c.field_key,
          custom_field_id: c.custom_field_id,
          position: c.position,
          visible: c.visible,
        })),
      );
    }

    if (data.withTasks) {

      const { data: tasks } = await supabase.from("client_tasks").select("*").eq("pipeline_id", data.pipelineId).is("archived_at", null);
      for (const t of (tasks ?? []) as any[]) {
        const columnId = map.get(t.column_id);
        if (!columnId) continue;
        const { data: newTask } = await supabase
          .from("client_tasks")
          .insert({
            organization_id: orgId,
            client_id: t.client_id,
            pipeline_id: copy.id,
            column_id: columnId,
            title: t.title,
            subtitle: t.subtitle,
            description: t.description,
            briefing: t.briefing,
            references_text: t.references_text,
            internal_notes: t.internal_notes,
            drive_url: t.drive_url,
            assignee_id: t.assignee_id,
            priority: t.priority,
            due_date: t.due_date,
            labels: t.labels,
            position: t.position,
            created_by: userId,
          })
          .select("id")
          .single();

        const { data: fieldValues } = await supabase
          .from("client_task_field_values")
          .select("custom_field_id, value")
          .eq("task_id", t.id);
        if (newTask && (fieldValues ?? []).length > 0) {
          await supabase.from("client_task_field_values").insert(
            ((fieldValues ?? []) as any[]).map((v) => ({
              organization_id: orgId,
              task_id: newTask.id,
              custom_field_id: v.custom_field_id,
              value: v.value,
              updated_by: userId,
            })),
          );
        }
      }
    }


    return { id: copy.id as string };
  });

// ───────────────────────────── Colunas ──────────────────────────────────────

export const createColumn = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ pipelineId: z.string().uuid(), name: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const position = await nextPosition(supabase, "client_pipeline_columns", { pipeline_id: data.pipelineId });
    const { data: created, error } = await supabase
      .from("client_pipeline_columns")
      .insert({ organization_id: orgId, pipeline_id: data.pipelineId, name: data.name, position })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: created.id as string };
  });

export const updateColumn = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        columnId: z.string().uuid(),
        patch: z.object({
          name: z.string().optional(),
          color: z.string().optional(),
          archived_at: z.string().nullable().optional(),
        }),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("client_pipeline_columns").update(data.patch).eq("id", data.columnId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reorderColumns = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ ids: z.array(z.string().uuid()) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    for (const [index, id] of data.ids.entries()) {
      await supabase.from("client_pipeline_columns").update({ position: index }).eq("id", id);
    }
    return { ok: true };
  });

export const deleteColumn = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        columnId: z.string().uuid(),
        tasks: z.enum(["move", "archive"]).default("archive"),
        moveToColumnId: z.string().uuid().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    if (data.tasks === "move" && data.moveToColumnId) {
      await supabase.from("client_tasks").update({ column_id: data.moveToColumnId }).eq("column_id", data.columnId);
    } else {
      await supabase
        .from("client_tasks")
        .update({ archived_at: new Date().toISOString() })
        .eq("column_id", data.columnId)
        .is("archived_at", null);
    }
    const { error, count } = await supabase.from("client_pipeline_columns").delete({ count: "exact" }).eq("id", data.columnId);
    if (error) throw new Error(error.message);
    if (!count) throw new Error("Somente administradores podem excluir colunas.");
    return { ok: true };
  });

// ───────────────────────────── Quadro ───────────────────────────────────────

export const getPipelineBoard = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ pipelineId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);

    const [pipelineRes, columnsRes, tasksRes, profilesRes] = await Promise.all([
      supabase.from("client_pipelines").select("*").eq("id", data.pipelineId).maybeSingle(),
      supabase.from("client_pipeline_columns").select("*").eq("pipeline_id", data.pipelineId).is("archived_at", null).order("position"),
      supabase.from("client_tasks").select("*").eq("pipeline_id", data.pipelineId).is("archived_at", null).order("position"),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
    ]);
    if (!pipelineRes.data) throw new Error("Esteira não encontrada");

    const profiles = (profilesRes.data ?? []) as { id: string; full_name: string | null; email: string | null }[];
    const nameOf = new Map(profiles.map((p) => [p.id, p.full_name ?? p.email ?? "—"]));

    return {
      pipeline: pipelineRes.data,
      canDelete: await canDelete(supabase, userId, orgId),
      members: profiles.map((p) => ({ id: p.id, name: p.full_name ?? p.email ?? "—" })),
      columns: ((columnsRes.data ?? []) as any[]).map((c) => ({ id: c.id, name: c.name, color: c.color, position: c.position })),
      tasks: ((tasksRes.data ?? []) as any[]).map((t) => ({
        id: t.id,
        columnId: t.column_id,
        title: t.title,
        subtitle: t.subtitle,
        priority: t.priority,
        dueDate: t.due_date,
        labels: (t.labels ?? []) as string[],
        assigneeId: t.assignee_id,
        assigneeName: t.assignee_id ? nameOf.get(t.assignee_id) ?? null : null,
        position: t.position,
        completedAt: t.completed_at,
      })),
    };
  });

// ───────────────────────────── Tarefas ──────────────────────────────────────

const taskInput = z.object({
  clientId: z.string().uuid(),
  pipelineId: z.string().uuid(),
  columnId: z.string().uuid(),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  description: z.string().optional(),
  briefing: z.string().optional(),
  referencesText: z.string().optional(),
  internalNotes: z.string().optional(),
  driveUrl: z.string().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  dueDate: z.string().nullable().optional(),
  labels: z.array(z.string()).default([]),
});

export const createTask = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => taskInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const position = await nextPosition(supabase, "client_tasks", { column_id: data.columnId });
    const { data: created, error } = await supabase
      .from("client_tasks")
      .insert({
        organization_id: orgId,
        client_id: data.clientId,
        pipeline_id: data.pipelineId,
        column_id: data.columnId,
        title: data.title,
        subtitle: data.subtitle || null,
        description: data.description || null,
        briefing: data.briefing || null,
        references_text: data.referencesText || null,
        internal_notes: data.internalNotes || null,
        drive_url: data.driveUrl || null,
        assignee_id: data.assigneeId ?? null,
        priority: data.priority,
        due_date: data.dueDate || null,
        labels: data.labels,
        position,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: created.id as string };
  });

export const updateTask = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        taskId: z.string().uuid(),
        patch: z.object({
          title: z.string().optional(),
          subtitle: z.string().nullable().optional(),
          description: z.string().nullable().optional(),
          briefing: z.string().nullable().optional(),
          references_text: z.string().nullable().optional(),
          internal_notes: z.string().nullable().optional(),
          drive_url: z.string().nullable().optional(),
          assignee_id: z.string().uuid().nullable().optional(),
          priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
          due_date: z.string().nullable().optional(),
          labels: z.array(z.string()).optional(),
          column_id: z.string().uuid().optional(),
          completed_at: z.string().nullable().optional(),
          archived_at: z.string().nullable().optional(),
        }),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("client_tasks").update(data.patch).eq("id", data.taskId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const moveTask = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z.object({ taskId: z.string().uuid(), columnId: z.string().uuid(), orderedIds: z.array(z.string().uuid()) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("client_tasks").update({ column_id: data.columnId }).eq("id", data.taskId);
    if (error) throw new Error(error.message);
    for (const [index, id] of data.orderedIds.entries()) {
      await supabase.from("client_tasks").update({ position: index }).eq("id", id);
    }
    return { ok: true };
  });

export const duplicateTask = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ taskId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: t } = await supabase.from("client_tasks").select("*").eq("id", data.taskId).maybeSingle();
    if (!t) throw new Error("Tarefa não encontrada");
    const position = await nextPosition(supabase, "client_tasks", { column_id: t.column_id });
    const { data: created, error } = await supabase
      .from("client_tasks")
      .insert({
        organization_id: t.organization_id,
        client_id: t.client_id,
        pipeline_id: t.pipeline_id,
        column_id: t.column_id,
        title: `${t.title} (cópia)`,
        subtitle: t.subtitle,
        description: t.description,
        briefing: t.briefing,
        references_text: t.references_text,
        internal_notes: t.internal_notes,
        drive_url: t.drive_url,
        assignee_id: t.assignee_id,
        priority: t.priority,
        due_date: t.due_date,
        labels: t.labels,
        position,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: created.id as string };
  });

export const deleteTask = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ taskId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error, count } = await supabase.from("client_tasks").delete({ count: "exact" }).eq("id", data.taskId);
    if (error) throw new Error(error.message);
    if (!count) throw new Error("Somente administradores podem excluir tarefas.");
    return { ok: true };
  });

export const getTaskDetail = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ taskId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);

    const [taskRes, checklistRes, commentsRes, filesRes, activityRes, profilesRes, columnsRes] = await Promise.all([
      supabase.from("client_tasks").select("*").eq("id", data.taskId).maybeSingle(),
      supabase.from("client_task_checklist").select("*").eq("task_id", data.taskId).order("position"),
      supabase.from("client_task_comments").select("*").eq("task_id", data.taskId).order("created_at"),
      supabase.from("client_task_attachments").select("*").eq("task_id", data.taskId).order("created_at"),
      supabase.from("client_task_activity").select("*").eq("task_id", data.taskId).order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
      supabase.from("client_tasks").select("pipeline_id").eq("id", data.taskId).maybeSingle(),
    ]);
    if (!taskRes.data) throw new Error("Tarefa não encontrada");

    const profiles = (profilesRes.data ?? []) as { id: string; full_name: string | null; email: string | null }[];
    const nameOf = new Map(profiles.map((p) => [p.id, p.full_name ?? p.email ?? "—"]));
    const { data: columns } = await supabase
      .from("client_pipeline_columns")
      .select("id, name")
      .eq("pipeline_id", columnsRes.data?.pipeline_id ?? taskRes.data.pipeline_id)
      .is("archived_at", null)
      .order("position");

    return {
      task: taskRes.data,
      canDelete: await canDelete(supabase, userId, orgId),
      members: profiles.map((p) => ({ id: p.id, name: p.full_name ?? p.email ?? "—" })),
      columns: (columns ?? []) as { id: string; name: string }[],
      checklist: (checklistRes.data ?? []) as any[],
      comments: ((commentsRes.data ?? []) as any[]).map((c) => ({
        ...c,
        userName: c.user_id ? nameOf.get(c.user_id) ?? "Alguém" : "Sistema",
      })),
      attachments: (filesRes.data ?? []) as any[],
      activity: ((activityRes.data ?? []) as any[]).map((a) => ({
        ...a,
        userName: a.user_id ? nameOf.get(a.user_id) ?? "Alguém" : "Sistema",
      })),
    };
  });

// ─────────────── Checklist / comentários / arquivos ─────────────────────────

export const addChecklistItem = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ taskId: z.string().uuid(), title: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const position = await nextPosition(supabase, "client_task_checklist", { task_id: data.taskId });
    const { error } = await supabase
      .from("client_task_checklist")
      .insert({ organization_id: orgId, task_id: data.taskId, title: data.title, position });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleChecklistItem = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ itemId: z.string().uuid(), done: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("client_task_checklist").update({ done: data.done }).eq("id", data.itemId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeChecklistItem = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ itemId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("client_task_checklist").delete().eq("id", data.itemId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ taskId: z.string().uuid(), body: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase
      .from("client_task_comments")
      .insert({ organization_id: orgId, task_id: data.taskId, user_id: userId, body: data.body });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const addAttachment = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) =>
    z
      .object({
        taskId: z.string().uuid(),
        name: z.string().min(1),
        url: z.string().min(1),
        kind: z.enum(["link", "drive", "file", "reference"]).default("link"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("client_task_attachments").insert({
      organization_id: orgId,
      task_id: data.taskId,
      name: data.name,
      url: data.url,
      kind: data.kind,
      created_by: userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeAttachment = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ attachmentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error, count } = await supabase
      .from("client_task_attachments")
      .delete({ count: "exact" })
      .eq("id", data.attachmentId);
    if (error) throw new Error(error.message);
    if (!count) throw new Error("Somente administradores podem excluir arquivos.");
    return { ok: true };
  });

/** Todos os arquivos e links das tarefas de um cliente. */
export const listClientAttachments = createServerFn({ method: "POST" })
  .middleware([guard])
  .inputValidator((d: unknown) => z.object({ clientId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data: tasks } = await supabase
      .from("client_tasks")
      .select("id, title")
      .eq("client_id", data.clientId);
    const list = (tasks ?? []) as { id: string; title: string }[];
    if (list.length === 0) return [];
    const titleOf = new Map(list.map((t) => [t.id, t.title]));
    const { data: files } = await supabase
      .from("client_task_attachments")
      .select("*")
      .in("task_id", list.map((t) => t.id))
      .order("created_at", { ascending: false });
    return ((files ?? []) as any[]).map((f) => ({
      id: f.id,
      name: f.name,
      url: f.url,
      kind: f.kind,
      createdAt: f.created_at,
      taskId: f.task_id,
      taskTitle: titleOf.get(f.task_id) ?? "—",
    }));
  });
