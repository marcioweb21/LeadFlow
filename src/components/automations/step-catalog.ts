import {
  MessageSquare,
  Mic,
  Image as ImageIcon,
  Video,
  Paperclip,
  Clock,
  GitBranch,
  ArrowRightLeft,
  UserCog,
  Tag,
  TagsIcon,
  PencilLine,
  ListChecks,
  Bell,
  CheckCircle2,
  Workflow,
  type LucideIcon,
} from "lucide-react";

/**
 * Catálogo único de tipos de etapa.
 * O componente visual do canvas e o menu "Adicionar etapa" leem daqui,
 * então adicionar um novo tipo exige apenas uma entrada nesta lista.
 */
export type StepType =
  | "trigger"
  | "delay"
  | "whatsapp_message"
  | "whatsapp_audio"
  | "whatsapp_image"
  | "whatsapp_video"
  | "whatsapp_file"
  | "condition"
  | "task"
  | "notification"
  | "move_pipeline_stage"
  | "change_responsible"
  | "add_tag"
  | "remove_tag"
  | "update_field"
  | "end";

export type StepCategory =
  | "Comunicação"
  | "Tempo"
  | "Lógica"
  | "CRM"
  | "Produtividade"
  | "Finalização"
  | "Gatilho";

export interface StepDefinition {
  type: StepType;
  label: string;
  description: string;
  category: StepCategory;
  icon: LucideIcon;
  /** classes de token semântico para o "chip" do ícone no node */
  tone: string;
  defaultName: string;
  defaultConfiguration: Record<string, unknown>;
  /** condição tem duas saídas (SIM / NÃO) */
  outputs: "single" | "branch" | "none";
}

export const STEP_DEFINITIONS: StepDefinition[] = [
  {
    type: "trigger",
    label: "Gatilho",
    description: "Evento que inicia a automação.",
    category: "Gatilho",
    icon: Workflow,
    tone: "bg-primary/10 text-primary",
    defaultName: "Gatilho",
    defaultConfiguration: {},
    outputs: "single",
  },
  {
    type: "whatsapp_message",
    label: "WhatsApp — Texto",
    description: "Enviar uma mensagem de texto pelo WhatsApp.",
    category: "Comunicação",
    icon: MessageSquare,
    tone: "bg-emerald-500/10 text-emerald-500",
    defaultName: "WhatsApp — Texto",
    defaultConfiguration: { body: "" },
    outputs: "single",
  },
  {
    type: "whatsapp_audio",
    label: "WhatsApp — Áudio",
    description: "Enviar um áudio gravado pelo WhatsApp.",
    category: "Comunicação",
    icon: Mic,
    tone: "bg-emerald-500/10 text-emerald-500",
    defaultName: "WhatsApp — Áudio",
    defaultConfiguration: { url: "" },
    outputs: "single",
  },
  {
    type: "whatsapp_image",
    label: "WhatsApp — Imagem",
    description: "Enviar uma imagem com legenda opcional.",
    category: "Comunicação",
    icon: ImageIcon,
    tone: "bg-emerald-500/10 text-emerald-500",
    defaultName: "WhatsApp — Imagem",
    defaultConfiguration: { url: "", caption: "" },
    outputs: "single",
  },
  {
    type: "whatsapp_video",
    label: "WhatsApp — Vídeo",
    description: "Enviar um vídeo com legenda opcional.",
    category: "Comunicação",
    icon: Video,
    tone: "bg-emerald-500/10 text-emerald-500",
    defaultName: "WhatsApp — Vídeo",
    defaultConfiguration: { url: "", caption: "" },
    outputs: "single",
  },
  {
    type: "whatsapp_file",
    label: "WhatsApp — Arquivo",
    description: "Enviar um documento ou arquivo ao lead.",
    category: "Comunicação",
    icon: Paperclip,
    tone: "bg-emerald-500/10 text-emerald-500",
    defaultName: "WhatsApp — Arquivo",
    defaultConfiguration: { url: "", filename: "" },
    outputs: "single",
  },
  {
    type: "delay",
    label: "Aguardar",
    description: "Esperar um determinado período antes de continuar.",
    category: "Tempo",
    icon: Clock,
    tone: "bg-amber-500/10 text-amber-500",
    defaultName: "Aguardar",
    defaultConfiguration: { amount: 5, unit: "minutes" },
    outputs: "single",
  },
  {
    type: "condition",
    label: "Condição",
    description: "Dividir o fluxo com base em uma regra.",
    category: "Lógica",
    icon: GitBranch,
    tone: "bg-violet-500/10 text-violet-500",
    defaultName: "Condição",
    defaultConfiguration: { field: "", op: "equals", value: "", branches: { yes: null, no: null } },
    outputs: "branch",
  },
  {
    type: "move_pipeline_stage",
    label: "Alterar etapa",
    description: "Mover o lead para outra etapa da pipeline.",
    category: "CRM",
    icon: ArrowRightLeft,
    tone: "bg-sky-500/10 text-sky-500",
    defaultName: "Alterar etapa",
    defaultConfiguration: { stage_id: null },
    outputs: "single",
  },
  {
    type: "change_responsible",
    label: "Alterar responsável",
    description: "Transferir o lead para outro usuário do time.",
    category: "CRM",
    icon: UserCog,
    tone: "bg-sky-500/10 text-sky-500",
    defaultName: "Alterar responsável",
    defaultConfiguration: { user_id: null },
    outputs: "single",
  },
  {
    type: "add_tag",
    label: "Adicionar tag",
    description: "Marcar o lead com uma tag.",
    category: "CRM",
    icon: Tag,
    tone: "bg-sky-500/10 text-sky-500",
    defaultName: "Adicionar tag",
    defaultConfiguration: { tag: "" },
    outputs: "single",
  },
  {
    type: "remove_tag",
    label: "Remover tag",
    description: "Retirar uma tag do lead.",
    category: "CRM",
    icon: TagsIcon,
    tone: "bg-sky-500/10 text-sky-500",
    defaultName: "Remover tag",
    defaultConfiguration: { tag: "" },
    outputs: "single",
  },
  {
    type: "update_field",
    label: "Atualizar campo",
    description: "Alterar o valor de um campo do lead.",
    category: "CRM",
    icon: PencilLine,
    tone: "bg-sky-500/10 text-sky-500",
    defaultName: "Atualizar campo",
    defaultConfiguration: { field: "", value: "" },
    outputs: "single",
  },
  {
    type: "task",
    label: "Criar tarefa",
    description: "Gerar uma tarefa para o responsável do lead.",
    category: "Produtividade",
    icon: ListChecks,
    tone: "bg-orange-500/10 text-orange-500",
    defaultName: "Criar tarefa",
    defaultConfiguration: { title: "", due_in_minutes: 60 },
    outputs: "single",
  },
  {
    type: "notification",
    label: "Notificar usuário",
    description: "Avisar um usuário do time sobre o lead.",
    category: "Produtividade",
    icon: Bell,
    tone: "bg-orange-500/10 text-orange-500",
    defaultName: "Notificar usuário",
    defaultConfiguration: { user_id: null, message: "" },
    outputs: "single",
  },
  {
    type: "end",
    label: "Encerrar automação",
    description: "Finalizar o fluxo para o lead.",
    category: "Finalização",
    icon: CheckCircle2,
    tone: "bg-muted text-muted-foreground",
    defaultName: "Encerrar automação",
    defaultConfiguration: {},
    outputs: "none",
  },
];

export const STEP_BY_TYPE: Record<string, StepDefinition> = Object.fromEntries(
  STEP_DEFINITIONS.map((d) => [d.type, d]),
);

/** Ordem das categorias exibidas no menu "+ Adicionar etapa" (gatilho fica fora). */
export const MENU_CATEGORIES: StepCategory[] = [
  "Comunicação",
  "Tempo",
  "Lógica",
  "CRM",
  "Produtividade",
  "Finalização",
];

export function definitionsByCategory(category: StepCategory) {
  return STEP_DEFINITIONS.filter((d) => d.category === category);
}

export function fallbackDefinition(type: string): StepDefinition {
  return STEP_BY_TYPE[type] ?? (STEP_DEFINITIONS[STEP_DEFINITIONS.length - 1] as StepDefinition);
}

export function definitionOf(type: StepType): StepDefinition {
  return fallbackDefinition(type);
}

/** Resumo curto da configuração, exibido dentro do node. */
export function summarizeStep(step: { step_type: string; configuration: unknown; description?: string | null }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cfg: any = step.configuration ?? {};
  switch (step.step_type) {
    case "delay": {
      const unitLabel: Record<string, string> = {
        minutes: "minuto(s)",
        hours: "hora(s)",
        days: "dia(s)",
      };
      if (!cfg.amount) return "Período não definido";
      return `${cfg.amount} ${unitLabel[cfg.unit] ?? cfg.unit ?? ""}`.trim();
    }
    case "whatsapp_message":
      return cfg.body ? String(cfg.body).slice(0, 60) : "Mensagem não configurada";
    case "whatsapp_audio":
    case "whatsapp_image":
    case "whatsapp_video":
    case "whatsapp_file":
      return cfg.url ? String(cfg.url).slice(0, 50) : "Mídia não configurada";
    case "condition":
      return cfg.field ? `${cfg.field} ${cfg.op ?? ""} ${cfg.value ?? ""}`.trim() : "Regra não definida";
    case "add_tag":
    case "remove_tag":
      return cfg.tag ? `Tag: ${cfg.tag}` : "Tag não definida";
    case "update_field":
      return cfg.field ? `${cfg.field} → ${cfg.value ?? ""}` : "Campo não definido";
    case "task":
      return cfg.title ? String(cfg.title) : "Tarefa não configurada";
    case "notification":
      return cfg.message ? String(cfg.message).slice(0, 60) : "Notificação não configurada";
    case "end":
      return "Finalizar automação";
    default:
      return step.description || fallbackDefinition(step.step_type).description;
  }
}
