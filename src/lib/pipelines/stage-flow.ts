/**
 * Modelo (client-safe) da automação de uma ETAPA de funil.
 * O usuário monta a sequência pela interface; aqui compilamos para o grafo
 * que o motor de automações já sabe executar (automation_flows.graph).
 */
import type { FlowGraph, FlowNode } from "@/lib/automation/types";

export type StageStep =
  | { id: string; type: "wait"; minutes: number }
  | { id: string; type: "message"; text: string }
  | { id: string; type: "check_reply" }
  | { id: string; type: "task"; taskTitle: string; dueInMinutes: number }
  | { id: string; type: "move"; stageId: string }
  | { id: string; type: "notify"; text: string };

export type StageActionType = "stop" | "stay" | "next_stage" | "stage" | "task" | "assign" | "end";

export type StageAction = {
  type: StageActionType;
  stageId?: string | null;
  taskTitle?: string;
  dueInMinutes?: number;
  ownerId?: string | null;
};

export type StageAutomation = {
  enabled: boolean;
  steps: StageStep[];
  /** o que fazer quando o lead responde numa verificação */
  onReply: StageAction;
  /** o que fazer ao terminar a sequência */
  onComplete: StageAction;
};

export const DEFAULT_STAGE_AUTOMATION: StageAutomation = {
  enabled: false,
  steps: [],
  onReply: { type: "stop" },
  onComplete: { type: "stay" },
};

export const STEP_CATALOG: { type: StageStep["type"]; label: string; hint: string }[] = [
  { type: "wait", label: "Aguardar", hint: "Espera um tempo antes do próximo passo." },
  { type: "message", label: "Enviar WhatsApp", hint: "Mensagem automática pela conexão da agência." },
  { type: "check_reply", label: "Lead respondeu?", hint: "Se respondeu, aplica a ação configurada." },
  { type: "task", label: "Criar tarefa", hint: "Gera tarefa para o SDR responsável." },
  { type: "move", label: "Mover para etapa", hint: "Move o lead para outra etapa/funil." },
  { type: "notify", label: "Notificar time", hint: "Notificação interna no CRM." },
];

export const DELAY_PRESETS: { label: string; minutes: number }[] = [
  { label: "1 minuto", minutes: 1 },
  { label: "5 minutos", minutes: 5 },
  { label: "15 minutos", minutes: 15 },
  { label: "30 minutos", minutes: 30 },
  { label: "1 hora", minutes: 60 },
  { label: "3 horas", minutes: 180 },
  { label: "6 horas", minutes: 360 },
  { label: "1 dia", minutes: 1440 },
  { label: "2 dias", minutes: 2880 },
  { label: "3 dias", minutes: 4320 },
  { label: "5 dias", minutes: 7200 },
  { label: "7 dias", minutes: 10080 },
  { label: "10 dias", minutes: 14400 },
  { label: "15 dias", minutes: 21600 },
  { label: "30 dias", minutes: 43200 },
];

export const STAGE_VARIABLES = [
  "{{nome}}",
  "{{primeiro_nome}}",
  "{{telefone}}",
  "{{email}}",
  "{{empresa}}",
  "{{nome_sdr}}",
  "{{data_reuniao}}",
  "{{hora_reuniao}}",
  "{{link_reuniao}}",
  "{{nome_pipeline}}",
  "{{nome_etapa}}",
];

export const ENTRY_RULES: { value: string; label: string }[] = [
  { value: "manual", label: "Manualmente (SDR move o lead)" },
  { value: "automation", label: "Por automação de outro funil" },
  { value: "form_submitted", label: "Formulário preenchido" },
  { value: "meeting_done", label: "Reunião realizada" },
  { value: "meeting_cancelled", label: "Reunião cancelada" },
  { value: "no_reply", label: "Lead não respondeu" },
  { value: "lead_lost", label: "Lead perdeu a oportunidade" },
];

export function newStepId() {
  return `s_${Math.random().toString(36).slice(2, 9)}`;
}

export function defaultStep(type: StageStep["type"]): StageStep {
  const id = newStepId();
  switch (type) {
    case "wait":
      return { id, type, minutes: 5 };
    case "message":
      return { id, type, text: "Olá {{primeiro_nome}}, tudo bem? " };
    case "task":
      return { id, type, taskTitle: "Falar com o lead", dueInMinutes: 60 };
    case "move":
      return { id, type, stageId: "" };
    case "notify":
      return { id, type, text: "Lead precisa de atenção" };
    default:
      return { id, type: "check_reply" };
  }
}

export function humanDelay(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.round((minutes / 60) * 10) / 10} h`;
  return `${Math.round((minutes / 1440) * 10) / 10} dia(s)`;
}

export function describeStep(step: StageStep, stageName?: (id: string) => string) {
  switch (step.type) {
    case "wait":
      return `Aguardar ${humanDelay(step.minutes)}`;
    case "message":
      return `WhatsApp: ${step.text.slice(0, 40)}${step.text.length > 40 ? "…" : ""}`;
    case "check_reply":
      return "Verificar se o lead respondeu";
    case "task":
      return `Tarefa: ${step.taskTitle}`;
    case "move":
      return `Mover para ${stageName?.(step.stageId) ?? "etapa"}`;
    case "notify":
      return `Notificar: ${step.text.slice(0, 30)}`;
  }
}

/* ------------------------------------------------------------------ */
/* Compilador: StageAutomation → FlowGraph do motor                     */
/* ------------------------------------------------------------------ */

let counter = 0;
function nid(prefix: string) {
  counter += 1;
  return `${prefix}_${counter}_${Math.random().toString(36).slice(2, 6)}`;
}

function actionNodes(action: StageAction, nextStageId: string | null): FlowNode[] {
  const end: FlowNode = { id: nid("end"), type: "end" };
  switch (action.type) {
    case "next_stage":
    case "stage": {
      const target = action.type === "next_stage" ? nextStageId : (action.stageId ?? null);
      if (!target) return [end];
      return [{ id: nid("mv"), type: "move_stage", stageKey: undefined, ownerId: undefined, next: end.id, ...({ stageId: target } as any) }, end];
    }
    case "task":
      return [
        {
          id: nid("tk"),
          type: "create_task",
          taskTitle: action.taskTitle || "Assumir atendimento do lead",
          taskType: "follow_up",
          dueInMinutes: action.dueInMinutes ?? 30,
          next: end.id,
        },
        end,
      ];
    case "assign":
      return [{ id: nid("as"), type: "assign_owner", ownerId: action.ownerId ?? null, next: end.id }, end];
    default:
      return [end];
  }
}

/** Converte a sequência configurada da etapa no grafo executável do motor. */
export function compileStageGraph(doc: StageAutomation, nextStageId: string | null = null): FlowGraph {
  const nodes: FlowNode[] = [];
  const chain: FlowNode[] = [];

  for (const step of doc.steps) {
    switch (step.type) {
      case "wait":
        chain.push({ id: nid("w"), type: "wait", minutes: Math.max(1, step.minutes) });
        break;
      case "message":
        chain.push({ id: nid("msg"), type: "send_whatsapp", text: step.text });
        break;
      case "check_reply":
        chain.push({ id: nid("cond"), type: "condition", field: "replied", op: "eq", value: "sim" });
        break;
      case "task":
        chain.push({
          id: nid("tk"),
          type: "create_task",
          taskTitle: step.taskTitle,
          taskType: "follow_up",
          dueInMinutes: step.dueInMinutes,
        });
        break;
      case "move":
        chain.push({ id: nid("mv"), type: "move_stage", ...({ stageId: step.stageId } as any) });
        break;
      case "notify":
        chain.push({ id: nid("nt"), type: "notify", text: step.text });
        break;
    }
  }

  // Encadeia e resolve saídas
  const completion = actionNodes(doc.onComplete, nextStageId);
  const completionStart = completion[0]?.id ?? null;
  nodes.push(...completion);

  chain.forEach((node, index) => {
    const nextId = chain[index + 1]?.id ?? completionStart;
    if (node.type === "condition") {
      const reply = actionNodes(doc.onReply, nextStageId);
      nodes.push(...reply);
      node.onTrue = reply[0]?.id ?? null;
      node.onFalse = nextId;
    } else {
      node.next = nextId;
    }
    nodes.push(node);
  });

  return { nodes, startId: chain[0]?.id ?? completionStart };
}
