/** Funis de mensagens: modelo client-safe + compilação para o grafo do motor. */

import type { FlowGraph, FlowNode } from "./types";

export type Delay = { days: number; hours: number; minutes: number; seconds: number };

export type FunnelMessage = {
  id: string;
  name: string;
  channel: "whatsapp";
  type: "text" | "image" | "audio" | "video" | "document";
  text: string;
  mediaUrl?: string | null;
  active: boolean;
  /** "after_previous" = espera contada do passo anterior; "before_meeting" = X antes da reunião */
  timing: "after_previous" | "before_meeting";
  delay: Delay;
  /** usado quando timing = before_meeting */
  beforeMinutes?: number;
};

export type FunnelRules = {
  onReply: {
    enabled: boolean;
    action: "stop" | "pause" | "continue";
    moveStageId?: string | null;
    assignOwnerId?: string | null;
    createTask: boolean;
    taskTitle?: string;
    startFlowId?: string | null;
  };
};

export const EMPTY_DELAY: Delay = { days: 0, hours: 0, minutes: 0, seconds: 0 };

export const DEFAULT_RULES: FunnelRules = {
  onReply: { enabled: true, action: "stop", moveStageId: null, assignOwnerId: null, createTask: false, taskTitle: "Assumir atendimento", startFlowId: null },
};

export const TRIGGER_EVENTS: { value: string; label: string; needsStage?: boolean; hint: string }[] = [
  { value: "stage_entered", label: "Lead entrou na etapa", needsStage: true, hint: "Escolha o funil (pipeline) e a etapa." },
  { value: "pipeline_entered", label: "Lead entrou na pipeline", needsStage: true, hint: "Dispara em qualquer etapa da pipeline escolhida." },
  { value: "stage_left", label: "Lead saiu da etapa", needsStage: true, hint: "Dispara quando o lead deixa a etapa." },
  { value: "lead_created", label: "Lead criado", hint: "Assim que o lead entra no CRM." },
  { value: "form_submitted", label: "Formulário preenchido", hint: "Quando um formulário/quiz é enviado." },
  { value: "meeting_scheduled", label: "Reunião agendada", hint: "Ideal para o funil de lembretes." },
  { value: "meeting_cancelled", label: "Reunião cancelada", hint: "Quando a reunião é cancelada." },
  { value: "no_show", label: "No-show", hint: "Lead não compareceu." },
  { value: "lead_replied", label: "Lead respondeu no WhatsApp", hint: "Quando chega mensagem do lead." },
  { value: "lead_won", label: "Lead marcado como ganho", hint: "Quando a venda é fechada." },
  { value: "lead_lost", label: "Lead marcado como perdido", hint: "Quando o lead é perdido." },
  { value: "manual", label: "Início manual", hint: "Somente quando alguém inscrever o lead." },
];

export const MESSAGE_VARS = [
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

export function delayToSeconds(d: Delay | undefined | null) {
  if (!d) return 0;
  return (d.days || 0) * 86400 + (d.hours || 0) * 3600 + (d.minutes || 0) * 60 + (d.seconds || 0);
}

export function secondsToDelay(total: number): Delay {
  let rest = Math.max(0, Math.floor(total));
  const days = Math.floor(rest / 86400);
  rest -= days * 86400;
  const hours = Math.floor(rest / 3600);
  rest -= hours * 3600;
  const minutes = Math.floor(rest / 60);
  return { days, hours, minutes, seconds: rest - minutes * 60 };
}

export function formatSeconds(total: number) {
  if (!total) return "imediatamente";
  const d = secondsToDelay(total);
  const parts: string[] = [];
  if (d.days) parts.push(`${d.days} dia${d.days > 1 ? "s" : ""}`);
  if (d.hours) parts.push(`${d.hours}h`);
  if (d.minutes) parts.push(`${d.minutes}min`);
  if (d.seconds) parts.push(`${d.seconds}s`);
  return parts.join(" ");
}

export function newMessageId() {
  return `msg_${Math.random().toString(36).slice(2, 9)}`;
}

export function defaultMessage(index: number): FunnelMessage {
  return {
    id: newMessageId(),
    name: `Mensagem ${index + 1}`,
    channel: "whatsapp",
    type: "text",
    text: "Olá {{primeiro_nome}}! ",
    active: true,
    timing: "after_previous",
    delay: { ...EMPTY_DELAY, minutes: index === 0 ? 5 : 0, days: index === 0 ? 0 : 1 },
  };
}

/** Converte a lista simples de mensagens no grafo executado pelo motor. */
export function compileFunnelGraph(messages: FunnelMessage[]): FlowGraph {
  const active = (messages ?? []).filter((m) => m.active !== false);
  const nodes: FlowNode[] = [];
  const endId = "end";
  let startId: string | null = null;
  let previousLink: ((next: string) => void) | null = null;

  const link = (id: string) => {
    if (previousLink) previousLink(id);
    else startId = id;
  };

  active.forEach((m) => {
    if (m.timing === "before_meeting") {
      const waitNode: FlowNode = { id: `w_${m.id}`, type: "wait_until_meeting", beforeMinutes: m.beforeMinutes ?? 1440, next: null };
      nodes.push(waitNode);
      link(waitNode.id);
      previousLink = (next) => (waitNode.next = next);
    } else {
      const seconds = delayToSeconds(m.delay);
      if (seconds > 0) {
        const waitNode: FlowNode = { id: `w_${m.id}`, type: "wait", seconds, next: null };
        nodes.push(waitNode);
        link(waitNode.id);
        previousLink = (next) => (waitNode.next = next);
      }
    }
    const msgNode: FlowNode = { id: m.id, type: "send_whatsapp", label: m.name, text: m.text, next: null };
    nodes.push(msgNode);
    link(msgNode.id);
    previousLink = (next) => (msgNode.next = next);
  });

  nodes.push({ id: endId, type: "end" });
  link(endId);

  return { nodes, startId: startId ?? endId };
}
