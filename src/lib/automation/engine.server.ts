import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { BusinessHours, FlowGraph, FlowNode } from "./types";

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

type Flow = {
  id: string;
  organization_id: string;
  name: string;
  trigger_type: string;
  trigger_config: any;
  graph: any;
  business_hours: any;
  stop_on_reply: boolean;
  allow_reentry: boolean;
  is_active: boolean;
};

type Run = {
  id: string;
  organization_id: string;
  flow_id: string;
  lead_id: string;
  appointment_id: string | null;
  status: string;
  context: any;
};

function graphOf(flow: Flow): FlowGraph {
  const g = (flow.graph ?? {}) as FlowGraph;
  return { nodes: g.nodes ?? [], startId: g.startId ?? g.nodes?.[0]?.id ?? null };
}

function nodeById(graph: FlowGraph, id: string | null | undefined) {
  if (!id) return null;
  return graph.nodes.find((n) => n.id === id) ?? null;
}

async function log(
  orgId: string,
  run: { id: string; flow_id: string; lead_id: string } | null,
  action: string,
  status: string,
  message?: string | null,
  nodeId?: string | null,
  payload: Record<string, unknown> = {},
) {
  await supabaseAdmin.from("automation_logs").insert({
    organization_id: orgId,
    run_id: run?.id ?? null,
    flow_id: run?.flow_id ?? null,
    lead_id: run?.lead_id ?? null,
    node_id: nodeId ?? null,
    action,
    status,
    message: message ?? null,
    payload: payload as never,
  });
}

/** Ajusta o horário para dentro da janela comercial do fluxo. */
export function applyBusinessHours(date: Date, hours: BusinessHours | null | undefined) {
  if (!hours?.enabled) return date;
  const days = hours.days?.length ? hours.days : [1, 2, 3, 4, 5];
  const [sh, sm] = (hours.start || "08:00").split(":").map(Number);
  const [eh, em] = (hours.end || "18:00").split(":").map(Number);
  const d = new Date(date);
  for (let i = 0; i < 14; i++) {
    const day = d.getUTCDay();
    const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
    const startMin = (sh ?? 8) * 60 + (sm ?? 0);
    const endMin = (eh ?? 18) * 60 + (em ?? 0);
    if (days.includes(day)) {
      if (minutes < startMin) {
        d.setUTCHours(sh ?? 8, sm ?? 0, 0, 0);
        return d;
      }
      if (minutes <= endMin) return d;
    }
    d.setUTCDate(d.getUTCDate() + 1);
    d.setUTCHours(sh ?? 8, sm ?? 0, 0, 0);
  }
  return d;
}

export function renderTemplate(text: string, vars: Record<string, string>) {
  return text.replace(/\{\{\s*([\w_]+)\s*\}\}/g, (_m, key: string) => vars[key] ?? "");
}

async function templateVars(orgId: string, leadId: string, appointmentId: string | null) {
  const { data: lead } = await supabaseAdmin
    .from("leads")
    .select("*, pipeline_stages(key, name), profiles:owner_id(full_name)")
    .eq("id", leadId)
    .maybeSingle();
  let appointment: any = null;
  if (appointmentId) {
    const { data } = await supabaseAdmin.from("appointments").select("*").eq("id", appointmentId).maybeSingle();
    appointment = data;
  } else {
    const { data } = await supabaseAdmin
      .from("appointments")
      .select("*")
      .eq("lead_id", leadId)
      .in("status", ["agendado", "confirmado"])
      .order("starts_at")
      .limit(1)
      .maybeSingle();
    appointment = data;
  }
  const starts = appointment?.starts_at ? new Date(appointment.starts_at) : null;
  const fmt = (opts: Intl.DateTimeFormatOptions) =>
    starts ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...opts }).format(starts) : "";
  const name = (lead as any)?.name ?? "";
  const pipelineName = await (async () => {
    const pid = (lead as any)?.pipeline_id;
    if (!pid) return "";
    const { data } = await supabaseAdmin.from("pipelines").select("name").eq("id", pid).maybeSingle();
    return data?.name ?? "";
  })();
  return {
    lead,
    appointment,
    vars: {
      nome: name,
      primeiro_nome: name.split(" ")[0] ?? "",
      telefone: (lead as any)?.whatsapp ?? "",
      email: (lead as any)?.email ?? "",
      empresa: (lead as any)?.company ?? "",
      nome_sdr: (lead as any)?.profiles?.full_name ?? "nosso time",
      nome_pipeline: pipelineName,
      nome_etapa: (lead as any)?.pipeline_stages?.name ?? "",
      sdr: (lead as any)?.profiles?.full_name ?? "nosso time",
      data_reuniao: fmt({ day: "2-digit", month: "2-digit" }),
      hora_reuniao: fmt({ hour: "2-digit", minute: "2-digit" }),
      link_reuniao: appointment?.meeting_url ?? "",
    } as Record<string, string>,
  };
}

/* ------------------------------------------------------------------ */
/* Envio de WhatsApp pelo sistema                                       */
/* ------------------------------------------------------------------ */

async function sendSystemWhatsapp(orgId: string, leadId: string, text: string) {
  const { ensureConversation, providerForOrg, persistMessage } = await import("@/lib/whatsapp/connector.server");
  const { data: lead } = await supabaseAdmin.from("leads").select("name, whatsapp").eq("id", leadId).maybeSingle();
  if (!lead?.whatsapp) throw new Error("Lead sem WhatsApp cadastrado");
  const { conversation, contact } = await ensureConversation(orgId, lead.whatsapp, { name: lead.name, leadId });
  const { provider } = await providerForOrg(orgId);
  const { data: contactRow } = await supabaseAdmin
    .from("whatsapp_contacts")
    .select("phone_normalized")
    .eq("id", contact.id)
    .maybeSingle();
  const result = await provider.sendMessage(contactRow!.phone_normalized, text, null);
  await persistMessage({
    orgId,
    conversationId: conversation.id,
    contactId: contact.id,
    leadId,
    direction: "outgoing",
    messageType: "text",
    content: text,
    providerMessageId: result.providerMessageId,
    status: "sent",
    senderName: "Automação",
  });
  return result.providerMessageId;
}

/* ------------------------------------------------------------------ */
/* Agendamento de nós                                                   */
/* ------------------------------------------------------------------ */

async function scheduleNode(flow: Flow, run: Run, node: FlowNode, when: Date) {
  const scheduled = applyBusinessHours(when, flow.business_hours as BusinessHours);
  const idempotencyKey = `${run.id}:${node.id}:${scheduled.toISOString().slice(0, 16)}`;
  await supabaseAdmin.from("automation_runs").update({ current_node_id: node.id }).eq("id", run.id);
  const { error } = await supabaseAdmin.from("automation_jobs").insert({
    organization_id: flow.organization_id,
    run_id: run.id,
    flow_id: flow.id,
    lead_id: run.lead_id,
    node_id: node.id,
    kind: node.type,
    payload: node as never,
    scheduled_at: scheduled.toISOString(),
    idempotency_key: idempotencyKey,
  });
  if (error && !error.message.includes("duplicate")) throw new Error(error.message);
}

/** Avança o fluxo a partir de um nó (executando imediatos ou agendando esperas). */
async function advance(flow: Flow, run: Run, nodeId: string | null | undefined) {
  const graph = graphOf(flow);
  let current = nodeById(graph, nodeId);
  let guard = 0;

  while (current && guard++ < 50) {
    if (current.type === "end") {
      await finishRun(run, "completed", "Fluxo concluído");
      return;
    }

    if (current.type === "wait") {
      const waitSeconds = current.seconds ?? (current.minutes ?? 60) * 60;
      const when = new Date(Date.now() + waitSeconds * 1000);
      await scheduleNode(flow, run, nodeById(graph, current.next) ?? current, when);
      if (!nodeById(graph, current.next)) await finishRun(run, "completed", "Fluxo concluído");
      return;
    }

    if (current.type === "wait_until_meeting") {
      const { appointment } = await templateVars(flow.organization_id, run.lead_id, run.appointment_id);
      if (!appointment?.starts_at) {
        await finishRun(run, "completed", "Sem reunião agendada para aguardar");
        return;
      }
      const target = new Date(new Date(appointment.starts_at).getTime() - (current.beforeMinutes ?? 0) * 60000);
      const next = nodeById(graph, current.next);
      if (!next) {
        await finishRun(run, "completed", "Fluxo concluído");
        return;
      }
      await scheduleNode(flow, run, next, target > new Date() ? target : new Date());
      return;
    }

    // Nós imediatos: executa agora e segue
    const nextId = await executeNode(flow, run, current);
    current = nodeById(graph, nextId);
  }

  if (!current) await finishRun(run, "completed", "Fluxo concluído");
}

async function finishRun(run: Run, status: string, reason: string) {
  await supabaseAdmin
    .from("automation_runs")
    .update({ status, ended_at: new Date().toISOString(), end_reason: reason, current_node_id: null })
    .eq("id", run.id);
  await supabaseAdmin
    .from("automation_jobs")
    .update({ status: "cancelled" })
    .eq("run_id", run.id)
    .eq("status", "pending");
  await log(run.organization_id, run, "run_finished", status, reason);
}

/* ------------------------------------------------------------------ */
/* Execução de nós                                                      */
/* ------------------------------------------------------------------ */

async function evaluateCondition(orgId: string, run: Run, node: FlowNode) {
  const { lead, appointment } = await templateVars(orgId, run.lead_id, run.appointment_id);
  const l = lead as any;
  let raw: string | number = "";
  switch (node.field) {
    case "stage_key":
      raw = l?.pipeline_stages?.key ?? "";
      break;
    case "replied": {
      const { data: msg } = await supabaseAdmin
        .from("whatsapp_messages")
        .select("id")
        .eq("lead_id", run.lead_id)
        .eq("direction", "incoming")
        .gte("sent_at", (run as any).started_at ?? new Date(0).toISOString())
        .limit(1);
      raw = msg?.length ? "sim" : "nao";
      break;
    }
    case "has_meeting":
      raw = appointment?.starts_at ? "sim" : "nao";
      break;
    case "score":
      raw = l?.score ?? 0;
      break;
    default:
      raw = l?.[node.field ?? ""] ?? "";
  }
  const target = node.value ?? "";
  switch (node.op) {
    case "neq":
      return String(raw) !== target;
    case "contains":
      return String(raw).toLowerCase().includes(target.toLowerCase());
    case "gt":
      return Number(raw) > Number(target);
    case "lt":
      return Number(raw) < Number(target);
    default:
      return String(raw) === target;
  }
}

/** Executa um nó imediato e devolve o id do próximo nó. */
async function executeNode(flow: Flow, run: Run, node: FlowNode): Promise<string | null> {
  const orgId = flow.organization_id;
  try {
    switch (node.type) {
      case "send_whatsapp": {
        const { vars } = await templateVars(orgId, run.lead_id, run.appointment_id);
        const text = renderTemplate(node.text ?? "", vars).trim();
        if (!text) throw new Error("Mensagem vazia");
        const providerMessageId = await sendSystemWhatsapp(orgId, run.lead_id, text);
        await log(orgId, run, "send_whatsapp", "ok", text.slice(0, 200), node.id, { providerMessageId });
        break;
      }
      case "condition": {
        const result = await evaluateCondition(orgId, run, node);
        await log(orgId, run, "condition", "ok", `${node.field} ${node.op} ${node.value} → ${result ? "sim" : "não"}`, node.id);
        return (result ? node.onTrue : node.onFalse) ?? null;
      }
      case "move_stage": {
        if (node.stageId) {
          const { moveLeadToStageId } = await import("@/lib/pipelines/move.server");
          await moveLeadToStageId(orgId, run.lead_id, node.stageId, { reason: `Automação ${flow.name}` });
          await log(orgId, run, "move_stage", "ok", node.stageId, node.id);
          break;
        }
        if (node.stageKey) {
          const { moveLeadToStageKey } = await import("@/lib/scheduling.server");
          await moveLeadToStageKey(orgId, run.lead_id, node.stageKey);
        }
        await log(orgId, run, "move_stage", "ok", node.stageKey ?? null, node.id);
        break;
      }
      case "assign_owner": {
        await supabaseAdmin.from("leads").update({ owner_id: node.ownerId ?? null }).eq("id", run.lead_id);
        await log(orgId, run, "assign_owner", "ok", node.ownerId ?? null, node.id);
        break;
      }
      case "create_task": {
        const { data: lead } = await supabaseAdmin.from("leads").select("owner_id").eq("id", run.lead_id).maybeSingle();
        await supabaseAdmin.from("tasks").insert({
          organization_id: orgId,
          lead_id: run.lead_id,
          assigned_to: lead?.owner_id ?? null,
          title: node.taskTitle ?? "Tarefa da automação",
          type: node.taskType ?? "automation",
          due_at: new Date(Date.now() + (node.dueInMinutes ?? 60) * 60000).toISOString(),
        });
        await log(orgId, run, "create_task", "ok", node.taskTitle ?? null, node.id);
        break;
      }
      case "notify": {
        const { notifyOrg } = await import("@/lib/scheduling.server");
        const { vars } = await templateVars(orgId, run.lead_id, run.appointment_id);
        await notifyOrg(orgId, renderTemplate(node.text ?? "Automação", vars), `Fluxo ${flow.name}`, "automation", run.lead_id);
        await log(orgId, run, "notify", "ok", node.text ?? null, node.id);
        break;
      }
      case "update_field": {
        const { vars } = await templateVars(orgId, run.lead_id, run.appointment_id);
        const patch: Record<string, unknown> = { [node.fieldKey ?? "next_action"]: renderTemplate(node.fieldValue ?? "", vars) };
        await supabaseAdmin.from("leads").update(patch as never).eq("id", run.lead_id);
        await log(orgId, run, "update_field", "ok", node.fieldKey ?? null, node.id);
        break;
      }
      default:
        break;
    }
  } catch (e) {
    await log(orgId, run, node.type, "error", (e as Error).message, node.id);
    throw e;
  }
  await supabaseAdmin
    .from("automation_runs")
    .update({ last_action: node.type, last_action_at: new Date().toISOString() })
    .eq("id", run.id);
  return node.next ?? null;
}

/* ------------------------------------------------------------------ */
/* Inscrição (triggers)                                                 */
/* ------------------------------------------------------------------ */

export async function enrollLead(
  flow: Flow,
  leadId: string,
  appointmentId: string | null,
  dedupeKey = "default",
  delaySeconds = 0,
) {
  const { data: existing } = await supabaseAdmin
    .from("automation_runs")
    .select("id, status")
    .eq("flow_id", flow.id)
    .eq("lead_id", leadId)
    .eq("dedupe_key", dedupeKey)
    .maybeSingle();

  if (existing) {
    if (existing.status === "active" || existing.status === "paused") return null;
    if (existing.status !== "cancelled" && !flow.allow_reentry) return null;
    await supabaseAdmin.from("automation_runs").delete().eq("id", existing.id);
  }

  const { data: run, error } = await supabaseAdmin
    .from("automation_runs")
    .insert({
      organization_id: flow.organization_id,
      flow_id: flow.id,
      lead_id: leadId,
      appointment_id: appointmentId,
      dedupe_key: dedupeKey,
      status: "active",
    })
    .select("*")
    .single();
  if (error) return null;

  await log(flow.organization_id, run as Run, "run_started", "ok", `Fluxo ${flow.name}`);
  await supabaseAdmin.from("activities").insert({
    organization_id: flow.organization_id,
    lead_id: leadId,
    type: "automation",
    title: `🤖 Automação iniciada: ${flow.name}`,
  });
  const startId = graphOf(flow).startId;
  if (delaySeconds > 0 && startId) {
    await scheduleNode(
      flow,
      run as Run,
      { id: `__start_${run.id}`, type: "noop" as never, next: startId },
      new Date(Date.now() + delaySeconds * 1000),
    );
  } else {
    await advance(flow, run as Run, startId);
  }
  return run as Run;
}

/** Ponto único de disparo de eventos do CRM para o motor. */
export async function triggerAutomation(
  orgId: string,
  event: string,
  params: { leadId: string; stageKey?: string | null; stageId?: string | null; appointmentId?: string | null },
) {
  const { data: flows } = await supabaseAdmin
    .from("automation_flows")
    .select("*")
    .eq("organization_id", orgId)
    .eq("is_active", true)
    .eq("trigger_type", event);

  for (const flow of (flows ?? []) as Flow[]) {
    const stageId = (flow as any).stage_id as string | null | undefined;
    if (event === "stage_entered" && stageId) {
      if (stageId !== params.stageId) continue;
    } else {
      const wantedStage = (flow.trigger_config ?? {}).stageKey as string | undefined;
      if (event === "stage_entered" && wantedStage && wantedStage !== params.stageKey) continue;
    }
    const dedupe = params.appointmentId ?? (event === "stage_entered" ? `${params.stageId ?? params.stageKey}` : "default");
    try {
      await enrollLead(flow, params.leadId, params.appointmentId ?? null, dedupe);
    } catch (e) {
      await log(orgId, null, "enroll_error", "error", (e as Error).message);
    }
  }

  await runTriggers(orgId, event, params);
}

/** Gatilhos configuráveis (Automações → Gatilhos): pipeline/etapa + evento + espera. */
async function runTriggers(
  orgId: string,
  event: string,
  params: { leadId: string; stageKey?: string | null; stageId?: string | null; appointmentId?: string | null },
) {
  const events = event === "stage_entered" ? ["stage_entered", "pipeline_entered"] : [event];
  const { data: triggers } = await supabaseAdmin
    .from("automation_triggers")
    .select("*, automation_flows(*)")
    .eq("organization_id", orgId)
    .eq("is_active", true)
    .in("event", events);

  if (!triggers?.length) return;

  let stagePipelineId: string | null = null;
  if (params.stageId) {
    const { data: stage } = await supabaseAdmin.from("pipeline_stages").select("pipeline_id").eq("id", params.stageId).maybeSingle();
    stagePipelineId = stage?.pipeline_id ?? null;
  }

  for (const trigger of triggers as any[]) {
    const flow = trigger.automation_flows as Flow | null;
    if (!flow || !flow.is_active) continue;

    if (trigger.event === "stage_entered" && trigger.stage_id && trigger.stage_id !== params.stageId) continue;
    if (trigger.event === "pipeline_entered") {
      if (!trigger.pipeline_id || trigger.pipeline_id !== stagePipelineId) continue;
    } else if (trigger.pipeline_id && stagePipelineId && trigger.pipeline_id !== stagePipelineId) continue;

    const scope = params.appointmentId ?? params.stageId ?? params.stageKey ?? "default";
    const dedupe = `trg:${trigger.id}:${scope}`;
    try {
      await enrollLead(flow, params.leadId, params.appointmentId ?? null, dedupe, trigger.delay_seconds ?? 0);
    } catch (e) {
      await log(orgId, null, "enroll_error", "error", (e as Error).message);
    }
  }
}

/** Aplica as regras "se o lead responder" configuradas nos funis de mensagens. */
export async function applyReplyRules(orgId: string, leadId: string) {
  const { data: runs } = await supabaseAdmin
    .from("automation_runs")
    .select("*, automation_flows(id, name, rules, kind)")
    .eq("organization_id", orgId)
    .eq("lead_id", leadId)
    .in("status", ["active", "paused"]);

  for (const run of (runs ?? []) as any[]) {
    const rules = (run.automation_flows?.rules ?? {}) as any;
    const onReply = rules?.onReply;
    if (!onReply?.enabled) continue;
    if (run.status === "active" && onReply.action === "stop") {
      await cancelRun(orgId, run.id, null, "Lead respondeu");
    }

    if (onReply.moveStageId) {
      const { moveLeadToStageId } = await import("@/lib/pipelines/move.server");
      await moveLeadToStageId(orgId, leadId, onReply.moveStageId, { reason: "Lead respondeu" }).catch(() => null);
    }
    if (onReply.assignOwnerId) {
      await supabaseAdmin.from("leads").update({ owner_id: onReply.assignOwnerId }).eq("id", leadId);
    }
    if (onReply.createTask) {
      const { data: lead } = await supabaseAdmin.from("leads").select("owner_id").eq("id", leadId).maybeSingle();
      await supabaseAdmin.from("tasks").insert({
        organization_id: orgId,
        lead_id: leadId,
        assigned_to: onReply.assignOwnerId ?? lead?.owner_id ?? null,
        title: onReply.taskTitle || "Assumir atendimento",
        type: "follow_up",
        due_at: new Date(Date.now() + 15 * 60000).toISOString(),
      });
    }
    if (onReply.startFlowId) {
      const { data: nextFlow } = await supabaseAdmin.from("automation_flows").select("*").eq("id", onReply.startFlowId).maybeSingle();
      if (nextFlow?.is_active) await enrollLead(nextFlow as Flow, leadId, null, `reply:${run.id}`).catch(() => null);
    }
    await log(orgId, run, "reply_rules", "ok", `Regra de resposta aplicada (${onReply.action})`);
  }
}

/** Cancela execuções vinculadas a uma reunião (cancelamento ou remarcação). */
export async function cancelRunsForAppointment(orgId: string, appointmentId: string, reason = "Reunião cancelada") {
  const { data: runs } = await supabaseAdmin
    .from("automation_runs")
    .select("id")
    .eq("organization_id", orgId)
    .eq("appointment_id", appointmentId)
    .in("status", ["active", "paused"]);
  for (const run of runs ?? []) {
    await cancelRun(orgId, run.id, null, reason).catch(() => null);
  }
}

/** Pausa automações ativas do lead (resposta do lead ou intervenção manual do SDR). */
export async function pauseRunsForLead(orgId: string, leadId: string, reason: string, userId: string | null = null) {
  const { data: runs } = await supabaseAdmin
    .from("automation_runs")
    .select("*, automation_flows(stop_on_reply, name)")
    .eq("organization_id", orgId)
    .eq("lead_id", leadId)
    .eq("status", "active");

  for (const run of (runs ?? []) as any[]) {
    if (reason === "lead_replied" && run.automation_flows?.stop_on_reply === false) continue;
    await supabaseAdmin
      .from("automation_runs")
      .update({ status: "paused", paused_at: new Date().toISOString(), paused_by: userId, pause_reason: reason })
      .eq("id", run.id);
    await supabaseAdmin.from("automation_jobs").update({ status: "paused" }).eq("run_id", run.id).eq("status", "pending");
    await log(orgId, run, "run_paused", "ok", reason);
    await supabaseAdmin.from("activities").insert({
      organization_id: orgId,
      lead_id: leadId,
      type: "automation",
      title: reason === "lead_replied" ? "⏸️ Automação pausada — lead respondeu" : "⏸️ Automação pausada manualmente",
      description: run.automation_flows?.name ?? null,
    });
  }
}

export async function resumeRun(orgId: string, runId: string) {
  const { data: run } = await supabaseAdmin
    .from("automation_runs")
    .select("*")
    .eq("id", runId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!run) throw new Error("Execução não encontrada");
  const { data: flow } = await supabaseAdmin.from("automation_flows").select("*").eq("id", run.flow_id).single();
  await supabaseAdmin
    .from("automation_runs")
    .update({ status: "active", paused_at: null, pause_reason: null })
    .eq("id", runId);
  const { data: pending } = await supabaseAdmin
    .from("automation_jobs")
    .select("id")
    .eq("run_id", runId)
    .eq("status", "paused");
  if (pending?.length) {
    await supabaseAdmin
      .from("automation_jobs")
      .update({ status: "pending", scheduled_at: new Date().toISOString() })
      .eq("run_id", runId)
      .eq("status", "paused");
  } else {
    await advance(flow as Flow, run as Run, (run as any).current_node_id ?? graphOf(flow as Flow).startId);
  }
  await log(orgId, run as Run, "run_resumed", "ok", null);
  return { ok: true };
}

export async function cancelRun(orgId: string, runId: string, userId: string | null, reason = "Encerrada manualmente") {
  const { data: run } = await supabaseAdmin
    .from("automation_runs")
    .select("*")
    .eq("id", runId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!run) throw new Error("Execução não encontrada");
  await supabaseAdmin
    .from("automation_runs")
    .update({ status: "cancelled", ended_at: new Date().toISOString(), ended_by: userId, end_reason: reason })
    .eq("id", runId);
  await supabaseAdmin.from("automation_jobs").update({ status: "cancelled" }).eq("run_id", runId).in("status", ["pending", "paused"]);
  await log(orgId, run as Run, "run_cancelled", "ok", reason);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Processamento da fila (cron)                                         */
/* ------------------------------------------------------------------ */

export async function processDueJobs(limit = 25) {
  const now = new Date().toISOString();
  const { data: jobs } = await supabaseAdmin
    .from("automation_jobs")
    .select("*")
    .eq("status", "pending")
    .lte("scheduled_at", now)
    .order("scheduled_at")
    .limit(limit);

  let executed = 0;
  let failed = 0;

  for (const job of jobs ?? []) {
    const { data: claimed } = await supabaseAdmin
      .from("automation_jobs")
      .update({ status: "processing", attempts: job.attempts + 1 })
      .eq("id", job.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (!claimed) continue;

    const { data: run } = await supabaseAdmin.from("automation_runs").select("*").eq("id", job.run_id).maybeSingle();
    const { data: flow } = await supabaseAdmin.from("automation_flows").select("*").eq("id", job.flow_id).maybeSingle();

    if (!run || !flow || run.status !== "active" || !flow.is_active) {
      await supabaseAdmin.from("automation_jobs").update({ status: "cancelled" }).eq("id", job.id);
      continue;
    }

    try {
      const node = (job.payload ?? {}) as FlowNode;
      const nextId = await executeNode(flow as Flow, run as Run, node);
      await supabaseAdmin
        .from("automation_jobs")
        .update({ status: "sent", executed_at: new Date().toISOString() })
        .eq("id", job.id);
      await advance(flow as Flow, run as Run, nextId);
      executed++;
    } catch (e) {
      failed++;
      const message = (e as Error).message;
      const giveUp = job.attempts + 1 >= job.max_attempts;
      await supabaseAdmin
        .from("automation_jobs")
        .update({
          status: giveUp ? "failed" : "pending",
          last_error: message,
          scheduled_at: giveUp ? job.scheduled_at : new Date(Date.now() + 10 * 60000).toISOString(),
        })
        .eq("id", job.id);
      if (giveUp) {
        await supabaseAdmin
          .from("automation_runs")
          .update({ status: "paused", pause_reason: `Falha: ${message}`, paused_at: new Date().toISOString() })
          .eq("id", run.id);
      }
    }
  }

  return { executed, failed, picked: jobs?.length ?? 0 };
}

export { advance as advanceRun };
