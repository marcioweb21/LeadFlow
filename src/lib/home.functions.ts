import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveAccess } from "@/lib/access-control";

/**
 * Dados da Home ("Início") — centro de comando operacional.
 *
 * Uma única server function consolida todas as leituras para evitar dezenas de
 * requisições independentes. Tudo é escopado por `organization_id` do perfil do
 * usuário autenticado (isolamento entre workspaces) e usa `head: true` com
 * `count: "exact"` sempre que só precisamos de um número.
 */

type Supa = { from: (table: string) => any; rpc: (fn: string, args?: Record<string, unknown>) => any };

async function orgIdOf(supabase: Supa, userId: string): Promise<string> {
  const { data } = await (supabase.from("profiles") as any)
    .select("organization_id")
    .eq("id", userId)
    .maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

export type HomeAppointment = {
  id: string;
  startsAt: string;
  title: string;
  leadName: string | null;
  ownerName: string | null;
  status: string;
};

export type HomeActivity = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  actorName: string | null;
  createdAt: string;
};

export const getHomeOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = context.supabase as unknown as Supa;
    const userId = context.userId;
    const orgId = await orgIdOf(supabase, userId);
    const access = await resolveAccess(supabase, userId);

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const staleCutoff = new Date(now.getTime() - 7 * 86400000);
    const soon = new Date(now.getTime() + 4 * 3600000);

    const base = (table: string) => (supabase.from(table) as any).select("*", { count: "exact", head: true }).eq("organization_id", orgId);

    const [
      newLeadsToday,
      newLeadsYesterday,
      openConversations,
      meetingsToday,
      openDeals,
      overdueTasks,
      staleDeals,
      upcomingMeetings,
      wonThisMonth,
      awaitingLeads,
      appointments,
      activities,
      stages,
    ] = await Promise.all([
      base("leads").gte("created_at", startOfToday.toISOString()),
      base("leads").gte("created_at", startOfYesterday.toISOString()).lt("created_at", startOfToday.toISOString()),
      base("whatsapp_conversations").eq("status", "open"),
      base("appointments").gte("starts_at", startOfToday.toISOString()).lte("starts_at", endOfToday.toISOString()).neq("status", "cancelled"),
      base("leads").eq("status", "open"),
      base("tasks").in("status", ["pending", "in_progress"]).is("deleted_at", null).is("archived_at", null).lt("due_at", now.toISOString()),
      base("leads").eq("status", "open").lt("updated_at", staleCutoff.toISOString()),
      base("appointments").gte("starts_at", now.toISOString()).lte("starts_at", soon.toISOString()).neq("status", "cancelled"),
      (supabase.from("leads") as any)
        .select("deal_value")
        .eq("organization_id", orgId)
        .eq("status", "won")
        .gte("updated_at", startOfMonth.toISOString()),
      base("leads").eq("status", "open").is("next_action_at", null),
      (supabase.from("appointments") as any)
        .select("id, starts_at, status, notes, owner_id, lead_id, leads(name, company)")
        .eq("organization_id", orgId)
        .gte("starts_at", startOfToday.toISOString())
        .lte("starts_at", endOfToday.toISOString())
        .neq("status", "cancelled")
        .order("starts_at")
        .limit(5),
      (supabase.from("activities") as any)
        .select("id, type, title, description, actor_id, created_at")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .limit(8),
      (supabase.from("pipeline_stages") as any)
        .select("id, name, key, color, position")
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .order("position"),
    ]);

    // Tarefas do usuário: contagem de hoje + as 5 próximas para a Home.
    const [tasksTodayRes, nextTasksRes] = await Promise.all([
      base("tasks")
        .in("status", ["pending", "in_progress"])
        .is("deleted_at", null)
        .is("archived_at", null)
        .gte("due_at", startOfToday.toISOString())
        .lte("due_at", endOfToday.toISOString()),
      (supabase.from("tasks") as any)
        .select("id, title, due_at, priority, status")
        .eq("organization_id", orgId)
        .eq("assigned_to", userId)
        .in("status", ["pending", "in_progress"])
        .is("deleted_at", null)
        .is("archived_at", null)
        .order("due_at", { ascending: true, nullsFirst: false })
        .limit(5),
    ]);

    // Contagem/valor por etapa: apenas as colunas necessárias.
    const { data: openLeadRows } = await (supabase.from("leads") as any)
      .select("stage_id, deal_value")
      .eq("organization_id", orgId)
      .eq("status", "open");

    const stageRows = (stages.data ?? []) as Array<{ id: string; name: string; key: string; color: string }>;
    const byStage = new Map<string, { count: number; value: number }>();
    for (const row of (openLeadRows ?? []) as Array<{ stage_id: string | null; deal_value: number | null }>) {
      if (!row.stage_id) continue;
      const acc = byStage.get(row.stage_id) ?? { count: 0, value: 0 };
      acc.count += 1;
      acc.value += Number(row.deal_value ?? 0);
      byStage.set(row.stage_id, acc);
    }

    // Nomes de responsáveis e autores das atividades em uma única leitura.
    const peopleIds = Array.from(
      new Set(
        [
          ...((appointments.data ?? []) as any[]).map((a) => a.owner_id),
          ...((activities.data ?? []) as any[]).map((a) => a.actor_id),
        ].filter(Boolean) as string[],
      ),
    );
    let names = new Map<string, string>();
    if (peopleIds.length > 0) {
      const { data: profiles } = await (supabase.from("profiles") as any).select("id, full_name, email").in("id", peopleIds);
      names = new Map(((profiles ?? []) as any[]).map((p) => [p.id as string, (p.full_name || p.email || "Usuário") as string]));
    }

    const salesMonth = ((wonThisMonth.data ?? []) as Array<{ deal_value: number | null }>).reduce(
      (sum, r) => sum + Number(r.deal_value ?? 0),
      0,
    );

    const todayCount = newLeadsToday.count ?? 0;
    const yesterdayCount = newLeadsYesterday.count ?? 0;
    const leadsDelta = yesterdayCount > 0 ? Math.round(((todayCount - yesterdayCount) / yesterdayCount) * 100) : null;

    return {
      access: { full: access.full, modules: access.modules, roles: access.roles, workspaceRole: access.workspaceRole },
      cards: {
        newLeads: todayCount,
        newLeadsDelta: leadsDelta,
        openConversations: openConversations.count ?? 0,
        meetingsToday: meetingsToday.count ?? 0,
        openDeals: openDeals.count ?? 0,
        salesMonth,
        wonCount: (wonThisMonth.data ?? []).length,
      },
      attention: {
        overdueTasks: overdueTasks.count ?? 0,
        awaitingLeads: awaitingLeads.count ?? 0,
        upcomingMeetings: upcomingMeetings.count ?? 0,
        staleDeals: staleDeals.count ?? 0,
        tasksToday: tasksTodayRes.count ?? 0,
      },
      myTasks: ((nextTasksRes.data ?? []) as any[]).map((t) => ({
        id: t.id as string,
        title: t.title as string,
        dueAt: (t.due_at ?? null) as string | null,
        priority: t.priority as string,
      })),
      appointments: ((appointments.data ?? []) as any[]).map<HomeAppointment>((a) => ({
        id: a.id,
        startsAt: a.starts_at,
        title: a.notes || "Compromisso",
        leadName: a.leads?.name ?? a.leads?.company ?? null,
        ownerName: a.owner_id ? (names.get(a.owner_id) ?? null) : null,
        status: a.status,
      })),
      pipeline: stageRows.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        count: byStage.get(s.id)?.count ?? 0,
        value: byStage.get(s.id)?.value ?? 0,
      })),
      activities: ((activities.data ?? []) as any[]).map<HomeActivity>((a) => ({
        id: a.id,
        type: a.type,
        title: a.title,
        description: a.description ?? null,
        actorName: a.actor_id ? (names.get(a.actor_id) ?? null) : null,
        createdAt: a.created_at,
      })),
    };
  });
