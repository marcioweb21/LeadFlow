/** Modelo de dados do motor de automações (client-safe). */

export type FlowNodeType =
  | "wait"
  | "wait_until_meeting"
  | "send_whatsapp"
  | "condition"
  | "move_stage"
  | "assign_owner"
  | "create_task"
  | "notify"
  | "update_field"
  | "end";

export type FlowNode = {
  id: string;
  type: FlowNodeType;
  label?: string;
  /** próximo nó (padrão) */
  next?: string | null | undefined;
  /** wait */
  minutes?: number;
  /** wait em segundos (tem prioridade sobre minutes) */
  seconds?: number;
  /** wait_until_meeting: minutos ANTES da reunião (ex.: 1440 = 24h antes) */
  beforeMinutes?: number;
  /** send_whatsapp */
  text?: string;
  /** condition */
  field?: string;
  op?: string;
  value?: string;
  onTrue?: string | null | undefined;
  onFalse?: string | null | undefined;
  /** move_stage */
  stageKey?: string;
  /** move_stage por id (usado pelos funis de follow-up) */
  stageId?: string;
  /** assign_owner */
  ownerId?: string | null;
  /** create_task */
  taskTitle?: string;
  taskType?: string;
  dueInMinutes?: number;
  /** update_field */
  fieldKey?: string;
  fieldValue?: string;
};

export type FlowGraph = { nodes: FlowNode[]; startId?: string | null };

export type BusinessHours = {
  enabled: boolean;
  start: string;
  end: string;
  days: number[];
};

export const TRIGGERS: { value: string; label: string; needsStage?: boolean; hint: string }[] = [
  { value: "lead_created", label: "Lead criado", hint: "Dispara assim que um novo lead entra no CRM." },
  { value: "stage_entered", label: "Lead entrou na etapa", needsStage: true, hint: "Dispara quando o lead muda para a etapa escolhida." },
  { value: "meeting_scheduled", label: "Reunião agendada", hint: "Dispara quando uma reunião é marcada para o lead." },
  { value: "meeting_cancelled", label: "Reunião cancelada", hint: "Dispara quando a reunião é cancelada." },
  { value: "no_show", label: "No-show", hint: "Dispara quando o lead não comparece." },
  { value: "lead_replied", label: "Lead respondeu no WhatsApp", hint: "Dispara quando chega uma mensagem do lead." },
  { value: "manual", label: "Manual", hint: "Somente quando um SDR inscrever o lead." },
];

export const NODE_CATALOG: { type: FlowNodeType; label: string; description: string }[] = [
  { type: "send_whatsapp", label: "Enviar WhatsApp", description: "Mensagem pela conexão ativa da agência." },
  { type: "wait", label: "Esperar", description: "Aguarda um tempo antes do próximo passo." },
  { type: "wait_until_meeting", label: "Esperar até a reunião", description: "Agenda o passo X minutos antes da reunião." },
  { type: "condition", label: "Condição", description: "Divide o fluxo em caminho sim/não." },
  { type: "move_stage", label: "Mover etapa", description: "Move o lead na pipeline." },
  { type: "assign_owner", label: "Atribuir responsável", description: "Define o SDR dono do lead." },
  { type: "create_task", label: "Criar tarefa", description: "Cria tarefa para o time." },
  { type: "notify", label: "Notificar time", description: "Envia notificação interna." },
  { type: "update_field", label: "Atualizar campo", description: "Atualiza um campo do lead." },
  { type: "end", label: "Encerrar fluxo", description: "Finaliza a automação para o lead." },
];

export const CONDITION_FIELDS = [
  { value: "stage_key", label: "Etapa atual" },
  { value: "status", label: "Status do lead" },
  { value: "classification", label: "Classificação" },
  { value: "segment", label: "Segmento" },
  { value: "source", label: "Origem" },
  { value: "replied", label: "Lead respondeu (sim/nao)" },
  { value: "has_meeting", label: "Tem reunião marcada (sim/nao)" },
  { value: "score", label: "Score" },
];

export const CONDITION_OPS = [
  { value: "eq", label: "é igual a" },
  { value: "neq", label: "é diferente de" },
  { value: "contains", label: "contém" },
  { value: "gt", label: "maior que" },
  { value: "lt", label: "menor que" },
];

export const MESSAGE_VARIABLES = [
  "{{nome}}",
  "{{primeiro_nome}}",
  "{{empresa}}",
  "{{sdr}}",
  "{{data_reuniao}}",
  "{{hora_reuniao}}",
  "{{link_reuniao}}",
];

export const RUN_STATUS_LABEL: Record<string, string> = {
  active: "Ativa",
  paused: "Pausada",
  completed: "Concluída",
  cancelled: "Cancelada",
};

export function newNodeId() {
  return `n_${Math.random().toString(36).slice(2, 9)}`;
}

export function defaultNode(type: FlowNodeType): FlowNode {
  const base: FlowNode = { id: newNodeId(), type, next: null };
  switch (type) {
    case "wait":
      return { ...base, minutes: 60 };
    case "wait_until_meeting":
      return { ...base, beforeMinutes: 1440 };
    case "send_whatsapp":
      return { ...base, text: "Olá {{primeiro_nome}}! " };
    case "condition":
      return { ...base, field: "replied", op: "eq", value: "nao", onTrue: null, onFalse: null };
    case "move_stage":
      return { ...base, stageKey: "" };
    case "create_task":
      return { ...base, taskTitle: "Falar com o lead", taskType: "follow_up", dueInMinutes: 60 };
    case "notify":
      return { ...base, text: "Lead precisa de atenção" };
    case "update_field":
      return { ...base, fieldKey: "next_action", fieldValue: "" };
    default:
      return base;
  }
}
