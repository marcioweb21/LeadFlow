import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/**
 * Operação pós-venda: Clientes → Serviços → Projetos → Tarefas → Histórico.
 * Reaproveita as tabelas existentes (leads, tasks, activities, profiles).
 */

const CLIENT_STATUS = ["onboarding", "active", "attention", "inactive", "ended"] as const;
const PROJECT_STATUS = ["planning", "running", "review", "waiting_client", "done", "paused"] as const;
const PRIORITY = ["low", "medium", "high", "urgent"] as const;

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

async function logActivity(
  supabase: any,
  orgId: string,
  userId: string,
  payload: { type: string; title: string; clientId?: string | null; projectId?: string | null; leadId?: string | null },
) {
  await supabase.from("activities").insert({
    organization_id: orgId,
    actor_id: userId,
    type: payload.type,
    title: payload.title,
    client_id: payload.clientId ?? null,
    project_id: payload.projectId ?? null,
    lead_id: payload.leadId ?? null,
  });
}

function projectProgress(project: any, tasks: { project_id: string | null; status: string }[]) {
  const own = tasks.filter((t) => t.project_id === project.id);
  if (own.length === 0) return { total: 0, done: 0, progress: project.manual_progress ?? (project.status === "done" ? 100 : 0) };
  const done = own.filter((t) => t.status === "done").length;
  return { total: own.length, done, progress: Math.round((done / own.length) * 100) };
}

/* ------------------------------- Clientes ------------------------------- */

export const listClients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        search: z.string().optional(),
        status: z.string().optional(),
        limit: z.number().default(100),
        offset: z.number().default(0),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);

    let query = supabase
      .from("clients")
      .select("id, name, company, email, phone, owner_id, status, started_at, archived_at", { count: "exact" })
      .eq("organization_id", orgId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .range(data.offset, data.offset + data.limit - 1);

    if (data.status && data.status !== "all") query = query.eq("status", data.status);
    if (data.search) {
      const s = `%${data.search}%`;
      query = query.or(`name.ilike.${s},company.ilike.${s},email.ilike.${s},phone.ilike.${s}`);
    }

    const { data: clients, error, count } = await query;
    if (error) throw new Error(error.message);
    const ids = (clients ?? []).map((c: any) => c.id);

    const [{ data: services }, { data: projects }, { data: tasks }, { data: members }] = await Promise.all([
      ids.length ? supabase.from("client_services").select("id, client_id, name, value, billing_type, status").in("client_id", ids) : { data: [] },
      ids.length
        ? supabase.from("projects").select("id, client_id, name, status, due_on, archived_at").in("client_id", ids).is("archived_at", null)
        : { data: [] },
      ids.length
        ? supabase.from("tasks").select("id, client_id, project_id, title, due_at, status").in("client_id", ids).eq("status", "pending")
        : { data: [] },
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
    ]);

    const now = Date.now();
    const rows = (clients ?? []).map((c: any) => {
      const cServices = (services ?? []).filter((s: any) => s.client_id === c.id);
      const cProjects = (projects ?? []).filter((p: any) => p.client_id === c.id);
      const cTasks = (tasks ?? []).filter((t: any) => t.client_id === c.id);
      const overdue = cTasks.filter((t: any) => t.due_at && new Date(t.due_at).getTime() < now);
      const next = [...cTasks].sort((a: any, b: any) => (a.due_at ?? "").localeCompare(b.due_at ?? ""))[0] ?? null;
      const lateProject = cProjects.find((p: any) => p.due_on && p.status !== "done" && new Date(p.due_on).getTime() < now);
      return {
        ...c,
        owner: (members ?? []).find((m: any) => m.id === c.owner_id) ?? null,
        services: cServices,
        recurringValue: cServices
          .filter((s: any) => s.billing_type === "recurring" && s.status === "active")
          .reduce((acc: number, s: any) => acc + Number(s.value ?? 0), 0),
        activeProjects: cProjects.filter((p: any) => p.status !== "done").length,
        overdueTasks: overdue.length,
        lateProject: lateProject ? { id: lateProject.id, name: lateProject.name, due_on: lateProject.due_on } : null,
        nextDelivery: next ? { title: next.title, due_at: next.due_at, project_id: next.project_id } : null,
      };
    });

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [{ count: activeCount }, { count: newCount }, { count: projectsCount }] = await Promise.all([
      supabase.from("clients").select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("status", "active").is("archived_at", null),
      supabase.from("clients").select("id", { count: "exact", head: true }).eq("organization_id", orgId).gte("created_at", monthStart.toISOString()),
      supabase.from("projects").select("id", { count: "exact", head: true }).eq("organization_id", orgId).is("archived_at", null).neq("status", "done"),
    ]);

    return {
      clients: rows,
      total: count ?? rows.length,
      members: members ?? [],
      summary: {
        active: activeCount ?? 0,
        newThisMonth: newCount ?? 0,
        attention: rows.filter((r: any) => r.status === "attention" || r.overdueTasks > 0 || r.lateProject).length,
        activeProjects: projectsCount ?? 0,
        recurringValue: rows.reduce((acc: number, r: any) => acc + r.recurringValue, 0),
      },
    };
  });

export const getClient = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: client } = await supabase.from("clients").select("*").eq("id", data.id).maybeSingle();
    if (!client) throw new Error("Cliente não encontrado");

    const [{ data: services }, { data: projects }, { data: tasks }, { data: activities }, { data: members }] = await Promise.all([
      supabase.from("client_services").select("*").eq("client_id", data.id).order("created_at"),
      supabase.from("projects").select("*").eq("client_id", data.id).order("created_at", { ascending: false }),
      supabase
        .from("tasks")
        .select("id, title, due_at, status, priority, assigned_to, project_id, client_id, type")
        .eq("client_id", data.id)
        .order("due_at")
        .limit(100),
      supabase
        .from("activities")
        .select("id, type, title, description, created_at, actor_id, project_id")
        .eq("client_id", data.id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
    ]);

    const projectRows = (projects ?? []).map((p: any) => ({ ...p, ...projectProgress(p, tasks ?? []) }));
    return { client, services: services ?? [], projects: projectRows, tasks: tasks ?? [], activities: activities ?? [], members: members ?? [] };
  });

export const saveClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().min(2),
        company: z.string().nullable().optional(),
        email: z.string().nullable().optional(),
        phone: z.string().nullable().optional(),
        ownerId: z.string().uuid().nullable().optional(),
        status: z.enum(CLIENT_STATUS).optional(),
        notes: z.string().nullable().optional(),
        leadId: z.string().uuid().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const patch: Record<string, unknown> = {
      name: data.name,
      company: data.company ?? null,
      email: data.email ?? null,
      phone: data.phone ?? null,
      owner_id: data.ownerId ?? null,
      notes: data.notes ?? null,
    };
    if (data.status) patch["status"] = data.status;

    if (data.id) {
      const { error } = await supabase.from("clients").update(patch as never).eq("id", data.id);
      if (error) throw new Error(error.message);
      await logActivity(supabase, orgId, userId, { type: "client_updated", title: "Cliente atualizado", clientId: data.id });
      return { id: data.id };
    }

    const { data: created, error } = await supabase
      .from("clients")
      .insert({ ...patch, organization_id: orgId, lead_id: data.leadId ?? null, status: data.status ?? "onboarding" } as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await logActivity(supabase, orgId, userId, { type: "client_created", title: `Cliente criado: ${data.name}`, clientId: created.id, leadId: data.leadId ?? null });
    return { id: created.id };
  });

export const setClientStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), status: z.enum(CLIENT_STATUS) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const patch: Record<string, unknown> = { status: data.status };
    if (data.status === "ended") patch["ended_at"] = new Date().toISOString();
    const { error } = await supabase.from("clients").update(patch as never).eq("id", data.id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, orgId, userId, { type: "client_status", title: `Status alterado para ${data.status}`, clientId: data.id });
    return { ok: true };
  });

export const archiveClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("clients").update({ archived_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, orgId, userId, { type: "client_archived", title: "Cliente arquivado", clientId: data.id });
    return { ok: true };
  });

export const saveClientService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        clientId: z.string().uuid(),
        name: z.string().min(2),
        billingType: z.enum(["recurring", "project"]).default("recurring"),
        value: z.number().nullable().optional(),
        description: z.string().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const patch = {
      name: data.name,
      billing_type: data.billingType,
      value: data.value ?? null,
      description: data.description ?? null,
    };
    if (data.id) {
      const { error } = await supabase.from("client_services").update(patch as never).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: created, error } = await supabase
      .from("client_services")
      .insert({ ...patch, organization_id: orgId, client_id: data.clientId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await logActivity(supabase, orgId, userId, { type: "service_added", title: `Serviço contratado: ${data.name}`, clientId: data.clientId });
    return { id: created.id };
  });

export const deleteClientService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("client_services").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ------------------------ Venda ganha → Cliente ------------------------ */

export const getLeadConversion = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ leadId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: lead } = await supabase
      .from("leads")
      .select("id, name, company, email, whatsapp, deal_value, owner_id, status")
      .eq("id", data.leadId)
      .maybeSingle();
    if (!lead) throw new Error("Lead não encontrado");

    // Deduplicação: procura cliente existente pelo lead, e-mail, telefone ou empresa.
    const filters = [`lead_id.eq.${lead.id}`];
    if (lead.email) filters.push(`email.eq.${lead.email}`);
    if (lead.whatsapp) filters.push(`phone.eq.${lead.whatsapp}`);
    if (lead.company) filters.push(`company.eq.${lead.company}`);
    const { data: existing } = await supabase
      .from("clients")
      .select("id, name")
      .eq("organization_id", orgId)
      .or(filters.join(","))
      .maybeSingle();

    const { data: members } = await supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId);
    return { lead, existingClient: existing ?? null, members: members ?? [] };
  });

export const convertLeadToClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        leadId: z.string().uuid(),
        name: z.string().min(2),
        company: z.string().nullable().optional(),
        ownerId: z.string().uuid().nullable().optional(),
        serviceName: z.string().min(2),
        billingType: z.enum(["recurring", "project"]).default("recurring"),
        value: z.number().nullable().optional(),
        createProject: z.boolean().default(false),
        projectName: z.string().optional(),
        projectDueOn: z.string().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: lead } = await supabase
      .from("leads")
      .select("id, email, whatsapp, company")
      .eq("id", data.leadId)
      .maybeSingle();
    if (!lead) throw new Error("Lead não encontrado");

    const filters = [`lead_id.eq.${lead.id}`];
    if (lead.email) filters.push(`email.eq.${lead.email}`);
    if (lead.whatsapp) filters.push(`phone.eq.${lead.whatsapp}`);
    const { data: existing } = await supabase.from("clients").select("id").eq("organization_id", orgId).or(filters.join(",")).maybeSingle();
    if (existing) return { clientId: existing.id, duplicated: true };

    const { data: client, error } = await supabase
      .from("clients")
      .insert({
        organization_id: orgId,
        lead_id: lead.id,
        name: data.name,
        company: data.company ?? lead.company ?? null,
        email: lead.email ?? null,
        phone: lead.whatsapp ?? null,
        owner_id: data.ownerId ?? null,
        status: "onboarding",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { data: service } = await supabase
      .from("client_services")
      .insert({
        organization_id: orgId,
        client_id: client.id,
        name: data.serviceName,
        billing_type: data.billingType,
        value: data.value ?? null,
      })
      .select("id")
      .single();

    await logActivity(supabase, orgId, userId, {
      type: "client_created",
      title: `Venda convertida em cliente: ${data.name}`,
      clientId: client.id,
      leadId: lead.id,
    });

    let projectId: string | null = null;
    if (data.createProject) {
      const { data: project } = await supabase
        .from("projects")
        .insert({
          organization_id: orgId,
          client_id: client.id,
          service_id: service?.id ?? null,
          name: data.projectName?.trim() || `Onboarding ${data.name}`,
          status: "planning",
          owner_id: data.ownerId ?? null,
          starts_on: new Date().toISOString().slice(0, 10),
          due_on: data.projectDueOn || null,
          created_by: userId,
        })
        .select("id")
        .single();
      projectId = project?.id ?? null;
      if (projectId) {
        await logActivity(supabase, orgId, userId, {
          type: "project_created",
          title: `Projeto criado: ${data.projectName?.trim() || `Onboarding ${data.name}`}`,
          clientId: client.id,
          projectId,
        });
      }
    }

    return { clientId: client.id, projectId, duplicated: false };
  });

/* ------------------------------- Projetos ------------------------------- */

export const listProjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        search: z.string().optional(),
        status: z.string().optional(),
        clientId: z.string().uuid().optional(),
        includeArchived: z.boolean().default(false),
        limit: z.number().default(100),
        offset: z.number().default(0),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);

    let query = supabase
      .from("projects")
      .select("id, name, client_id, status, owner_id, starts_on, due_on, manual_progress, completed_at, archived_at, created_at", { count: "exact" })
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .range(data.offset, data.offset + data.limit - 1);

    if (!data.includeArchived) query = query.is("archived_at", null);
    if (data.clientId) query = query.eq("client_id", data.clientId);
    if (data.status && !["all", "late"].includes(data.status)) query = query.eq("status", data.status);
    if (data.search) query = query.ilike("name", `%${data.search}%`);

    const { data: projects, error, count } = await query;
    if (error) throw new Error(error.message);

    const [{ data: tasks }, { data: clients }, { data: members }] = await Promise.all([
      supabase.from("tasks").select("id, project_id, status").eq("organization_id", orgId).not("project_id", "is", null),
      supabase.from("clients").select("id, name, company").eq("organization_id", orgId),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
    ]);

    const now = Date.now();
    let rows = (projects ?? []).map((p: any) => ({
      ...p,
      ...projectProgress(p, tasks ?? []),
      client: (clients ?? []).find((c: any) => c.id === p.client_id) ?? null,
      owner: (members ?? []).find((m: any) => m.id === p.owner_id) ?? null,
      isLate: !!p.due_on && p.status !== "done" && new Date(p.due_on).getTime() < now,
    }));
    if (data.status === "late") rows = rows.filter((r: any) => r.isLate);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const { data: all } = await supabase
      .from("projects")
      .select("id, status, due_on, completed_at, archived_at")
      .eq("organization_id", orgId)
      .is("archived_at", null);

    const summary = {
      active: (all ?? []).filter((p: any) => !["done", "paused"].includes(p.status)).length,
      late: (all ?? []).filter((p: any) => p.due_on && p.status !== "done" && new Date(p.due_on).getTime() < now).length,
      review: (all ?? []).filter((p: any) => p.status === "review").length,
      doneThisMonth: (all ?? []).filter((p: any) => p.completed_at && new Date(p.completed_at) >= monthStart).length,
    };

    return { projects: rows, total: count ?? rows.length, clients: clients ?? [], members: members ?? [], summary };
  });

export const getProject = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: project } = await supabase.from("projects").select("*").eq("id", data.id).maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");

    const [{ data: tasks }, { data: teamRows }, { data: activities }, { data: members }, { data: client }] = await Promise.all([
      supabase
        .from("tasks")
        .select("id, title, description, due_at, status, priority, assigned_to, project_id, client_id, type, completed_at")
        .eq("project_id", data.id)
        .order("due_at"),
      supabase.from("project_members").select("user_id").eq("project_id", data.id),
      supabase
        .from("activities")
        .select("id, type, title, description, created_at, actor_id")
        .eq("project_id", data.id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
      project.client_id ? supabase.from("clients").select("id, name, company, status").eq("id", project.client_id).maybeSingle() : { data: null },
    ]);

    return {
      project: { ...project, ...projectProgress(project, tasks ?? []) },
      client: client ?? null,
      tasks: tasks ?? [],
      team: (teamRows ?? []).map((t: any) => t.user_id),
      activities: activities ?? [],
      members: members ?? [],
    };
  });

export const saveProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        clientId: z.string().uuid().nullable().optional(),
        name: z.string().min(2),
        description: z.string().nullable().optional(),
        status: z.enum(PROJECT_STATUS).optional(),
        ownerId: z.string().uuid().nullable().optional(),
        startsOn: z.string().nullable().optional(),
        dueOn: z.string().nullable().optional(),
        manualProgress: z.number().nullable().optional(),
        team: z.array(z.string().uuid()).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const patch: Record<string, unknown> = {
      client_id: data.clientId ?? null,
      name: data.name,
      description: data.description ?? null,
      owner_id: data.ownerId ?? null,
      starts_on: data.startsOn || null,
      due_on: data.dueOn || null,
    };
    if (data.status) {
      patch["status"] = data.status;
      patch["completed_at"] = data.status === "done" ? new Date().toISOString() : null;
    }
    if (data.manualProgress !== undefined) patch["manual_progress"] = data.manualProgress;

    let projectId = data.id ?? null;
    if (projectId) {
      const { error } = await supabase.from("projects").update(patch as never).eq("id", projectId);
      if (error) throw new Error(error.message);
      await logActivity(supabase, orgId, userId, {
        type: "project_updated",
        title: data.status ? `Projeto atualizado para ${data.status}` : "Projeto atualizado",
        clientId: data.clientId ?? null,
        projectId,
      });
    } else {
      const { data: created, error } = await supabase
        .from("projects")
        .insert({ ...patch, organization_id: orgId, status: data.status ?? "planning", created_by: userId } as never)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      projectId = created.id;
      await logActivity(supabase, orgId, userId, {
        type: "project_created",
        title: `Projeto criado: ${data.name}`,
        clientId: data.clientId ?? null,
        projectId,
      });
    }

    if (data.team) {
      await supabase.from("project_members").delete().eq("project_id", projectId);
      if (data.team.length) {
        await supabase
          .from("project_members")
          .insert(data.team.map((uid) => ({ organization_id: orgId, project_id: projectId, user_id: uid })));
      }
    }

    return { id: projectId };
  });

export const archiveProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("projects").update({ archived_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, orgId, userId, { type: "project_archived", title: "Projeto arquivado", projectId: data.id });
    return { ok: true };
  });

/* ----------------------------- Tarefas (ops) ---------------------------- */

export const listOpsTasks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        scope: z.string().default("open"),
        projectId: z.string().uuid().optional(),
        clientId: z.string().uuid().optional(),
        search: z.string().optional(),
        limit: z.number().default(300),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    let query = supabase
      .from("tasks")
      .select(
        "id, title, description, type, due_at, status, priority, completed_at, assigned_to, lead_id, client_id, project_id, leads(id, name, company)",
      )
      .eq("organization_id", orgId)
      .order("due_at")
      .limit(data.limit);

    if (data.projectId) query = query.eq("project_id", data.projectId);
    if (data.clientId) query = query.eq("client_id", data.clientId);
    if (data.search) query = query.ilike("title", `%${data.search}%`);

    const now = new Date();
    if (data.scope === "done") query = query.eq("status", "done");
    else if (data.scope === "mine") query = query.eq("status", "pending").eq("assigned_to", userId);
    else if (data.scope === "late") query = query.eq("status", "pending").lt("due_at", now.toISOString());
    else if (data.scope === "today") {
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      query = query.eq("status", "pending").lte("due_at", end.toISOString());
    } else query = query.eq("status", "pending");

    const { data: tasks, error } = await query;
    if (error) throw new Error(error.message);

    const [{ data: projects }, { data: clients }, { data: members }] = await Promise.all([
      supabase.from("projects").select("id, name, client_id").eq("organization_id", orgId).is("archived_at", null),
      supabase.from("clients").select("id, name, company").eq("organization_id", orgId).is("archived_at", null),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
    ]);

    return {
      tasks: (tasks ?? []).map((t: any) => ({
        ...t,
        project: (projects ?? []).find((p: any) => p.id === t.project_id) ?? null,
        client: (clients ?? []).find((c: any) => c.id === t.client_id) ?? null,
        assignee: (members ?? []).find((m: any) => m.id === t.assigned_to) ?? null,
      })),
      projects: projects ?? [],
      clients: clients ?? [],
      members: members ?? [],
    };
  });

export const saveTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        title: z.string().min(2),
        description: z.string().nullable().optional(),
        dueAt: z.string().nullable().optional(),
        assignedTo: z.string().uuid().nullable().optional(),
        clientId: z.string().uuid().nullable().optional(),
        projectId: z.string().uuid().nullable().optional(),
        leadId: z.string().uuid().nullable().optional(),
        priority: z.enum(PRIORITY).default("medium"),
        type: z.string().default("task"),
        status: z.enum(["pending", "done", "cancelled"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);

    let clientId = data.clientId ?? null;
    if (!clientId && data.projectId) {
      const { data: project } = await supabase.from("projects").select("client_id").eq("id", data.projectId).maybeSingle();
      clientId = project?.client_id ?? null;
    }

    const patch: Record<string, unknown> = {
      title: data.title,
      description: data.description ?? null,
      due_at: data.dueAt || new Date().toISOString(),
      assigned_to: data.assignedTo ?? null,
      client_id: clientId,
      project_id: data.projectId ?? null,
      lead_id: data.leadId ?? null,
      priority: data.priority,
      type: data.type,
    };
    if (data.status) {
      patch["status"] = data.status;
      patch["completed_at"] = data.status === "done" ? new Date().toISOString() : null;
    }

    if (data.id) {
      const { error } = await supabase.from("tasks").update(patch as never).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }

    const { data: created, error } = await supabase
      .from("tasks")
      .insert({ ...patch, organization_id: orgId, created_by: userId } as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await logActivity(supabase, orgId, userId, {
      type: "task_created",
      title: `Tarefa criada: ${data.title}`,
      clientId,
      projectId: data.projectId ?? null,
      leadId: data.leadId ?? null,
    });
    return { id: created.id };
  });

export const toggleTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), done: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: task } = await supabase.from("tasks").select("title, client_id, project_id").eq("id", data.id).maybeSingle();
    const { error } = await supabase
      .from("tasks")
      .update({ status: data.done ? "done" : "pending", completed_at: data.done ? new Date().toISOString() : null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    if (task && (task.client_id || task.project_id)) {
      await logActivity(supabase, orgId, userId, {
        type: data.done ? "task_completed" : "task_reopened",
        title: `${data.done ? "Tarefa concluída" : "Tarefa reaberta"}: ${task.title}`,
        clientId: task.client_id,
        projectId: task.project_id,
      });
    }
    return { ok: true };
  });

export const deleteTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("tasks").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------------------- Calendário ops ---------------------------- */

export const listOperationCalendar = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ from: z.string(), to: z.string() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const [{ data: appointments }, { data: tasks }, { data: projects }] = await Promise.all([
      supabase
        .from("appointments")
        .select("id, starts_at, ends_at, status, lead_id, leads(name, company)")
        .eq("organization_id", orgId)
        .gte("starts_at", data.from)
        .lte("starts_at", data.to),
      supabase
        .from("tasks")
        .select("id, title, due_at, status, project_id, client_id")
        .eq("organization_id", orgId)
        .gte("due_at", data.from)
        .lte("due_at", data.to),
      supabase
        .from("projects")
        .select("id, name, due_on, client_id, status")
        .eq("organization_id", orgId)
        .is("archived_at", null)
        .not("due_on", "is", null)
        .gte("due_on", data.from.slice(0, 10))
        .lte("due_on", data.to.slice(0, 10)),
    ]);

    const { data: clients } = await supabase.from("clients").select("id, name").eq("organization_id", orgId);
    const clientName = (id: string | null) => (id ? ((clients ?? []).find((c: any) => c.id === id)?.name ?? null) : null);

    return [
      ...(appointments ?? []).map((a: any) => ({
        id: `appointment-${a.id}`,
        kind: "meeting" as const,
        title: a.leads?.name ? `Reunião · ${a.leads.name}` : "Reunião",
        at: a.starts_at,
        subtitle: a.leads?.company ?? null,
        href: "/agendamentos",
      })),
      ...(tasks ?? []).map((t: any) => ({
        id: `task-${t.id}`,
        kind: "task" as const,
        title: t.title,
        at: t.due_at,
        subtitle: clientName(t.client_id),
        href: t.project_id ? `/projetos/${t.project_id}` : "/tarefas",
      })),
      ...(projects ?? []).map((p: any) => ({
        id: `project-${p.id}`,
        kind: "deadline" as const,
        title: `Prazo · ${p.name}`,
        at: `${p.due_on}T18:00:00`,
        subtitle: clientName(p.client_id),
        href: `/projetos/${p.id}`,
      })),
    ].sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
  });
