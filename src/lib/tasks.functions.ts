import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Módulo central de Tarefas do Lead Flow.
 *
 * Toda leitura/escrita usa o client autenticado do contexto — o isolamento por
 * workspace vive na policy de RLS (`organization_id = current_org_id()`).
 * As regras de quem pode editar/excluir são reaplicadas aqui no servidor.
 */

type Supa = { from: (t: string) => any };
type Ctx = { supabase: Supa; userId: string };

export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ["pending", "in_progress", "done", "archived", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

const SELECT =
  "id, title, description, notes, type, status, priority, due_at, tags, recurrence, assigned_to, created_by, lead_id, client_id, pipeline_id, stage_id, completed_at, completed_by, archived_at, archived_by, deleted_at, deleted_by, created_at, updated_at";

async function orgIdOf(supabase: Supa, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Workspace não encontrado");
  return data.organization_id as string;
}

/** Gestores (owner/admin/manager/ceo) enxergam e administram tarefas da equipe. */
async function scopeOf(supabase: Supa, userId: string, orgId: string) {
  const [{ data: member }, { data: roleRows }] = await Promise.all([
    supabase.from("workspace_members").select("role").eq("user_id", userId).eq("organization_id", orgId).eq("status", "active").maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
  ]);
  const wsRole = (member?.role as string | null) ?? null;
  const roles = ((roleRows ?? []) as { role: string }[]).map((r) => r.role);
  const isAdmin = wsRole === "owner" || wsRole === "admin" || roles.includes("admin") || roles.includes("ceo");
  const isManager = isAdmin || wsRole === "manager" || roles.includes("manager");
  return { wsRole, roles, isAdmin, isManager };
}

async function logEvent(supabase: Supa, orgId: string, taskId: string, actorId: string, type: string, description: string) {
  await supabase.from("task_events").insert({ organization_id: orgId, task_id: taskId, actor_id: actorId, type, description });
}

async function actorName(supabase: Supa, userId: string) {
  const { data } = await supabase.from("profiles").select("full_name, email").eq("id", userId).maybeSingle();
  return (data?.full_name || data?.email || "Alguém") as string;
}

async function notify(orgId: string, userId: string | null | undefined, type: string, title: string, body: string, taskId: string) {
  if (!userId) return;
  const { notifySafe } = await import("@/lib/notifications/service.server");
  await notifySafe({
    orgId,
    userIds: [userId],
    type,
    title,
    body,
    entityType: "task",
    entityId: taskId,
    actionUrl: `/tarefas?task=${taskId}`,
    actionLabel: "Abrir tarefa",
    dedupeKey: `${type}:${taskId}:${new Date().toISOString().slice(0, 13)}`,
  });
}

// ───────────────────────────────── Leitura ──────────────────────────────────

const filterSchema = z
  .object({
    quick: z.enum(["all", "mine", "today", "overdue", "upcoming", "done", "archived", "trash"]).default("all"),
    status: z.string().optional(),
    assignee: z.string().optional(),
    priority: z.string().optional(),
    search: z.string().optional(),
    leadId: z.string().uuid().optional(),
    clientId: z.string().uuid().optional(),
    pipelineId: z.string().uuid().optional(),
    stageId: z.string().uuid().optional(),
    tag: z.string().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    limit: z.number().default(300),
  })
  .default({});

export type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  notes: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_at: string | null;
  tags: string[];
  recurrence: { kind: string; days?: number[] } | null;
  assigned_to: string | null;
  assigned_name: string | null;
  created_by: string | null;
  created_name: string | null;
  lead_id: string | null;
  lead_name: string | null;
  client_id: string | null;
  client_name: string | null;
  pipeline_id: string | null;
  stage_id: string | null;
  stage_name: string | null;
  completed_at: string | null;
  archived_at: string | null;
  deleted_at: string | null;
  deleted_by_name: string | null;
  created_at: string;
  updated_at: string;
  can_edit: boolean;
  can_delete: boolean;
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

async function hydrate(supabase: Supa, rows: any[], userId: string, perms: { isAdmin: boolean; isManager: boolean }): Promise<TaskRow[]> {
  const userIds = new Set<string>();
  const leadIds = new Set<string>();
  const clientIds = new Set<string>();
  const stageIds = new Set<string>();
  for (const r of rows) {
    for (const id of [r.assigned_to, r.created_by, r.deleted_by]) if (id) userIds.add(id);
    if (r.lead_id) leadIds.add(r.lead_id);
    if (r.client_id) clientIds.add(r.client_id);
    if (r.stage_id) stageIds.add(r.stage_id);
  }

  const [profiles, leads, clients, stages] = await Promise.all([
    userIds.size ? supabase.from("profiles").select("id, full_name, email").in("id", [...userIds]) : Promise.resolve({ data: [] }),
    leadIds.size ? supabase.from("leads").select("id, name, company").in("id", [...leadIds]) : Promise.resolve({ data: [] }),
    clientIds.size ? supabase.from("clients").select("id, name").in("id", [...clientIds]) : Promise.resolve({ data: [] }),
    stageIds.size ? supabase.from("pipeline_stages").select("id, name").in("id", [...stageIds]) : Promise.resolve({ data: [] }),
  ]);

  const nameOf = new Map((profiles.data ?? []).map((p: any) => [p.id as string, (p.full_name || p.email || "Sem nome") as string]));
  const leadOf = new Map((leads.data ?? []).map((l: any) => [l.id as string, l.name as string]));
  const clientOf = new Map((clients.data ?? []).map((c: any) => [c.id as string, c.name as string]));
  const stageOf = new Map((stages.data ?? []).map((s: any) => [s.id as string, s.name as string]));

  return rows.map((r: any) => {
    const mine = r.assigned_to === userId || r.created_by === userId;
    return {
      ...r,
      tags: (r.tags ?? []) as string[],
      assigned_name: r.assigned_to ? (nameOf.get(r.assigned_to) ?? null) : null,
      created_name: r.created_by ? (nameOf.get(r.created_by) ?? null) : null,
      deleted_by_name: r.deleted_by ? (nameOf.get(r.deleted_by) ?? null) : null,
      lead_name: r.lead_id ? (leadOf.get(r.lead_id) ?? null) : null,
      client_name: r.client_id ? (clientOf.get(r.client_id) ?? null) : null,
      stage_name: r.stage_id ? (stageOf.get(r.stage_id) ?? null) : null,
      can_edit: perms.isManager || mine,
      can_delete: perms.isAdmin || (mine && r.created_by === userId),
    } as TaskRow;
  });
}

export const listTasksBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => filterSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);

    let query = supabase.from("tasks").select(SELECT).eq("organization_id", orgId).limit(data.limit);

    if (data.quick === "trash") {
      if (!perms.isAdmin) throw new Error("Apenas administradores acessam a lixeira.");
      query = query.not("deleted_at", "is", null).order("deleted_at", { ascending: false });
    } else {
      query = query.is("deleted_at", null).order("due_at", { ascending: true, nullsFirst: false });
    }

    // Quem não é gestor só enxerga as próprias tarefas.
    if (!perms.isManager) query = query.eq("assigned_to", userId);
    if (data.assignee && data.assignee !== "all") query = query.eq("assigned_to", data.assignee);

    const today = startOfToday();
    const endToday = new Date(today.getTime() + 86400000);

    switch (data.quick) {
      case "mine":
        query = query.eq("assigned_to", userId).is("archived_at", null).not("status", "in", "(done,cancelled)");
        break;
      case "today":
        query = query
          .is("archived_at", null)
          .not("status", "in", "(done,cancelled)")
          .gte("due_at", today.toISOString())
          .lt("due_at", endToday.toISOString());
        break;
      case "overdue":
        query = query.is("archived_at", null).not("status", "in", "(done,cancelled)").lt("due_at", new Date().toISOString());
        break;
      case "upcoming":
        query = query.is("archived_at", null).not("status", "in", "(done,cancelled)").gte("due_at", endToday.toISOString());
        break;
      case "done":
        query = query.eq("status", "done");
        break;
      case "archived":
        query = query.not("archived_at", "is", null);
        break;
      case "trash":
        break;
      default:
        query = query.is("archived_at", null).neq("status", "cancelled");
    }

    if (data.status && data.status !== "all") query = query.eq("status", data.status);
    if (data.priority && data.priority !== "all") query = query.eq("priority", data.priority);
    if (data.leadId) query = query.eq("lead_id", data.leadId);
    if (data.clientId) query = query.eq("client_id", data.clientId);
    if (data.pipelineId) query = query.eq("pipeline_id", data.pipelineId);
    if (data.stageId) query = query.eq("stage_id", data.stageId);
    if (data.tag) query = query.contains("tags", [data.tag]);
    if (data.from) query = query.gte("due_at", data.from);
    if (data.to) query = query.lte("due_at", data.to);
    if (data.search) {
      const s = `%${data.search}%`;
      query = query.or(`title.ilike.${s},description.ilike.${s},notes.ilike.${s}`);
    }

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    const tasks = await hydrate(supabase, rows ?? [], userId, perms);

    // ---- Contadores dos filtros rápidos (sempre no escopo visível do usuário).
    let counterQuery = supabase.from("tasks").select("id, status, due_at, assigned_to, archived_at").eq("organization_id", orgId).is("deleted_at", null).limit(2000);
    if (!perms.isManager) counterQuery = counterQuery.eq("assigned_to", userId);
    const { data: all } = await counterQuery;
    const list = (all ?? []) as any[];
    const open = list.filter((t) => !t.archived_at && t.status !== "done" && t.status !== "cancelled");
    const counts = {
      overdue: open.filter((t) => t.due_at && new Date(t.due_at) < new Date()).length,
      today: open.filter((t) => t.due_at && new Date(t.due_at) >= today && new Date(t.due_at) < endToday).length,
      upcoming: open.filter((t) => t.due_at && new Date(t.due_at) >= endToday).length,
      mine: open.filter((t) => t.assigned_to === userId).length,
      done: list.filter((t) => t.status === "done").length,
      archived: list.filter((t) => t.archived_at).length,
      all: open.length,
    };

    // ---- Visão de equipe (somente gestores).
    let team: Array<{ id: string; name: string; total: number; overdue: number; today: number; done: number }> = [];
    let members: Array<{ id: string; name: string }> = [];
    if (perms.isManager) {
      const { data: memberRows } = await supabase
        .from("workspace_members")
        .select("user_id, profiles!workspace_members_user_id_fkey(id, full_name, email)")
        .eq("organization_id", orgId)
        .eq("status", "active");
      members = ((memberRows ?? []) as any[])
        .map((m) => m.profiles)
        .filter(Boolean)
        .map((p: any) => ({ id: p.id as string, name: (p.full_name || p.email || "Sem nome") as string }));

      team = members.map((m) => {
        const owned = list.filter((t) => t.assigned_to === m.id);
        const ownedOpen = owned.filter((t) => !t.archived_at && t.status !== "done" && t.status !== "cancelled");
        return {
          id: m.id,
          name: m.name,
          total: owned.length,
          overdue: ownedOpen.filter((t) => t.due_at && new Date(t.due_at) < new Date()).length,
          today: ownedOpen.filter((t) => t.due_at && new Date(t.due_at) >= today && new Date(t.due_at) < endToday).length,
          done: owned.filter((t) => t.status === "done").length,
        };
      });
    } else {
      const name = await actorName(supabase, userId);
      members = [{ id: userId, name }];
    }

    return { tasks, counts, team, members, perms: { isAdmin: perms.isAdmin, isManager: perms.isManager }, me: userId };
  });

export const getTaskDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);
    const { data: row, error } = await supabase.from("tasks").select(SELECT).eq("id", data.id).eq("organization_id", orgId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Tarefa não encontrada");
    if (!perms.isManager && row.assigned_to !== userId && row.created_by !== userId) {
      throw new Error("Você não tem acesso a esta tarefa.");
    }
    const [task] = await hydrate(supabase, [row], userId, perms);
    const { data: events } = await supabase
      .from("task_events")
      .select("id, type, description, created_at, actor_id")
      .eq("task_id", data.id)
      .order("created_at", { ascending: false })
      .limit(50);
    return { task, events: (events ?? []) as any[] };
  });

/** Opções de vínculo (leads, clientes, pipeline) para os seletores do modal. */
export const getTaskOptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ search: z.string().optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const s = data.search ? `%${data.search}%` : null;

    let leadQuery = supabase.from("leads").select("id, name, company").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(30);
    if (s) leadQuery = leadQuery.or(`name.ilike.${s},company.ilike.${s}`);

    let clientQuery = supabase.from("clients").select("id, name").eq("organization_id", orgId).order("name").limit(30);
    if (s) clientQuery = clientQuery.ilike("name", s);

    const [{ data: leads }, { data: clients }, { data: stages }] = await Promise.all([
      leadQuery,
      clientQuery,
      supabase.from("pipeline_stages").select("id, name, pipeline_id").eq("organization_id", orgId).order("position"),
    ]);
    return { leads: leads ?? [], clients: clients ?? [], stages: stages ?? [] };
  });

// ───────────────────────────────── Escrita ──────────────────────────────────

const taskInput = z.object({
  title: z.string().min(2, "Informe um título"),
  description: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  assignedTo: z.string().uuid().optional().nullable(),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  status: z.enum(TASK_STATUSES).default("pending"),
  dueAt: z.string().optional().nullable(),
  leadId: z.string().uuid().optional().nullable(),
  clientId: z.string().uuid().optional().nullable(),
  pipelineId: z.string().uuid().optional().nullable(),
  stageId: z.string().uuid().optional().nullable(),
  tags: z.array(z.string()).default([]),
  recurrence: z.object({ kind: z.enum(["daily", "weekly", "monthly", "custom"]), days: z.array(z.number()).optional() }).nullable().optional(),
});

export const createTaskFull = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => taskInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);

    const assignee = data.assignedTo ?? userId;
    if (!perms.isManager && assignee !== userId) throw new Error("Você só pode criar tarefas para você.");

    const { data: created, error } = await supabase
      .from("tasks")
      .insert({
        organization_id: orgId,
        title: data.title,
        description: data.description ?? null,
        notes: data.notes ?? null,
        type: "task",
        status: data.status,
        priority: data.priority,
        due_at: data.dueAt || null,
        assigned_to: assignee,
        created_by: userId,
        lead_id: data.leadId ?? null,
        client_id: data.clientId ?? null,
        pipeline_id: data.pipelineId ?? null,
        stage_id: data.stageId ?? null,
        tags: data.tags,
        recurrence: data.recurrence ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const who = await actorName(supabase, userId);
    await logEvent(supabase, orgId, created.id, userId, "created", `${who} criou esta tarefa`);
    if (assignee !== userId) {
      await logEvent(supabase, orgId, created.id, userId, "assigned", `${who} atribuiu a tarefa`);
      await notify(orgId, assignee, "task_created", "Nova tarefa atribuída", data.title, created.id);
    }
    return { id: created.id as string };
  });

async function loadTask(supabase: Supa, orgId: string, id: string) {
  const { data } = await supabase.from("tasks").select(SELECT).eq("id", id).eq("organization_id", orgId).maybeSingle();
  if (!data) throw new Error("Tarefa não encontrada");
  return data as any;
}

function assertEdit(task: any, userId: string, perms: { isManager: boolean }) {
  if (!perms.isManager && task.assigned_to !== userId && task.created_by !== userId) {
    throw new Error("Você não pode alterar esta tarefa.");
  }
}

export const updateTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => taskInput.partial().extend({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);
    const task = await loadTask(supabase, orgId, data.id);
    assertEdit(task, userId, perms);

    const patch: Record<string, unknown> = {};
    if (data.title !== undefined) patch["title"] = data.title;
    if (data.description !== undefined) patch["description"] = data.description;
    if (data.notes !== undefined) patch["notes"] = data.notes;
    if (data.priority !== undefined) patch["priority"] = data.priority;
    if (data.status !== undefined) patch["status"] = data.status;
    if (data.dueAt !== undefined) patch["due_at"] = data.dueAt || null;
    if (data.leadId !== undefined) patch["lead_id"] = data.leadId;
    if (data.clientId !== undefined) patch["client_id"] = data.clientId;
    if (data.pipelineId !== undefined) patch["pipeline_id"] = data.pipelineId;
    if (data.stageId !== undefined) patch["stage_id"] = data.stageId;
    if (data.tags !== undefined) patch["tags"] = data.tags;
    if (data.recurrence !== undefined) patch["recurrence"] = data.recurrence;
    if (data.assignedTo !== undefined) {
      if (!perms.isManager && data.assignedTo !== userId) throw new Error("Você não pode reatribuir esta tarefa.");
      patch["assigned_to"] = data.assignedTo;
    }
    if (data.status === "done" && task.status !== "done") {
      patch["completed_at"] = new Date().toISOString();
      patch["completed_by"] = userId;
    }

    const { error } = await supabase.from("tasks").update(patch).eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);

    const who = await actorName(supabase, userId);
    if (data.assignedTo !== undefined && data.assignedTo !== task.assigned_to) {
      await logEvent(supabase, orgId, data.id, userId, "assigned", `${who} alterou o responsável`);
      await notify(orgId, data.assignedTo, "task_created", "Tarefa atribuída a você", task.title, data.id);
    } else {
      await logEvent(supabase, orgId, data.id, userId, "updated", `${who} atualizou a tarefa`);
      if (task.assigned_to && task.assigned_to !== userId) {
        await notify(orgId, task.assigned_to, "task_created", "Tarefa atualizada", task.title, data.id);
      }
    }
    return { ok: true };
  });

export const setTaskStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), status: z.enum(TASK_STATUSES) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);
    const task = await loadTask(supabase, orgId, data.id);
    assertEdit(task, userId, perms);

    const patch: Record<string, unknown> = { status: data.status };
    if (data.status === "done") {
      patch["completed_at"] = new Date().toISOString();
      patch["completed_by"] = userId;
    } else {
      patch["completed_at"] = null;
      patch["completed_by"] = null;
    }
    const { error } = await supabase.from("tasks").update(patch).eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);

    const who = await actorName(supabase, userId);
    const label = data.status === "done" ? "concluiu" : data.status === "in_progress" ? "iniciou" : data.status === "cancelled" ? "cancelou" : "reabriu";
    await logEvent(supabase, orgId, data.id, userId, data.status, `${who} ${label} a tarefa`);

    if (task.lead_id && data.status === "done") {
      await supabase.from("leads").update({ next_action: null, next_action_at: null }).eq("id", task.lead_id);
      await supabase.from("activities").insert({
        organization_id: orgId,
        lead_id: task.lead_id,
        actor_id: userId,
        type: "task_completed",
        title: `Tarefa concluída: ${task.title}`,
      });
    }
    if (data.status === "done" && task.created_by && task.created_by !== userId) {
      await notify(orgId, task.created_by, "task_created", "Tarefa concluída", task.title, data.id);
    }
    return { ok: true };
  });

export const archiveTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), archived: z.boolean().default(true) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);
    const task = await loadTask(supabase, orgId, data.id);
    assertEdit(task, userId, perms);

    const { error } = await supabase
      .from("tasks")
      .update(
        data.archived
          ? { archived_at: new Date().toISOString(), archived_by: userId }
          : { archived_at: null, archived_by: null },
      )
      .eq("id", data.id)
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    const who = await actorName(supabase, userId);
    await logEvent(supabase, orgId, data.id, userId, data.archived ? "archived" : "unarchived", `${who} ${data.archived ? "arquivou" : "desarquivou"} a tarefa`);
    return { ok: true };
  });

/** Exclusão segura: marca deleted_at/deleted_by e some das listas. */
export const deleteTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);
    const task = await loadTask(supabase, orgId, data.id);
    if (!perms.isAdmin && task.created_by !== userId) throw new Error("Você não pode excluir tarefas de outros usuários.");

    const { error } = await supabase
      .from("tasks")
      .update({ deleted_at: new Date().toISOString(), deleted_by: userId })
      .eq("id", data.id)
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    const who = await actorName(supabase, userId);
    await logEvent(supabase, orgId, data.id, userId, "deleted", `${who} excluiu a tarefa`);
    return { ok: true };
  });

export const restoreTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);
    if (!perms.isAdmin) throw new Error("Apenas administradores restauram tarefas.");
    const { error } = await supabase.from("tasks").update({ deleted_at: null, deleted_by: null }).eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    const who = await actorName(supabase, userId);
    await logEvent(supabase, orgId, data.id, userId, "restored", `${who} restaurou a tarefa`);
    return { ok: true };
  });

export const purgeTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);
    if (!perms.isAdmin) throw new Error("Apenas administradores excluem definitivamente.");
    const { error } = await supabase.from("tasks").delete().eq("id", data.id).eq("organization_id", orgId).not("deleted_at", "is", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const duplicateTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const orgId = await orgIdOf(supabase, userId);
    const perms = await scopeOf(supabase, userId, orgId);
    const task = await loadTask(supabase, orgId, data.id);
    assertEdit(task, userId, perms);

    const { data: copy, error } = await supabase
      .from("tasks")
      .insert({
        organization_id: orgId,
        title: `${task.title} (cópia)`,
        description: task.description,
        notes: task.notes,
        type: task.type ?? "task",
        status: "pending",
        priority: task.priority,
        due_at: task.due_at,
        assigned_to: task.assigned_to,
        created_by: userId,
        lead_id: task.lead_id,
        client_id: task.client_id,
        pipeline_id: task.pipeline_id,
        stage_id: task.stage_id,
        tags: task.tags ?? [],
        recurrence: task.recurrence,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const who = await actorName(supabase, userId);
    await logEvent(supabase, orgId, copy.id, userId, "created", `${who} duplicou a tarefa`);
    return { id: copy.id as string };
  });
