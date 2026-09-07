/**
 * Catálogo de notificações do Lead Flow.
 * Client-safe: usado tanto pelo motor no servidor quanto pela tela de preferências.
 */
import type { ModuleKey } from "@/lib/access-control";

export const NOTIFICATION_CATEGORIES = ["leads", "tasks", "meetings", "followup", "system"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<NotificationCategory, string> = {
  leads: "Leads",
  tasks: "Tarefas",
  meetings: "Reuniões",
  followup: "Follow-up",
  system: "Sistema",
};

export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export type NotificationTypeDef = {
  key: string;
  label: string;
  description: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  /** Módulo exigido para receber esta notificação (respeita as permissões do CRM). */
  module?: ModuleKey;
};

export const NOTIFICATION_TYPES: NotificationTypeDef[] = [
  { key: "new_lead", label: "Novo lead", description: "Um lead novo entrou no funil.", category: "leads", priority: "normal" },
  { key: "lead_assigned", label: "Lead atribuído", description: "Um lead foi atribuído a você.", category: "leads", priority: "high" },
  { key: "lead_replied", label: "Nova resposta do lead", description: "O lead respondeu uma mensagem.", category: "leads", priority: "high" },
  { key: "task_created", label: "Nova tarefa", description: "Uma tarefa foi atribuída a você.", category: "tasks", priority: "normal" },
  { key: "task_due", label: "Tarefa próxima do prazo", description: "Aviso antes do vencimento da tarefa.", category: "tasks", priority: "normal" },
  { key: "task_overdue", label: "Tarefa atrasada", description: "A tarefa passou do prazo.", category: "tasks", priority: "high" },
  { key: "meeting_scheduled", label: "Nova reunião", description: "Uma reunião foi agendada.", category: "meetings", priority: "normal" },
  { key: "meeting_reminder", label: "Lembrete de reunião", description: "Lembretes antes da reunião.", category: "meetings", priority: "high" },
  { key: "followup_due", label: "Follow-up pendente", description: "É hora de retomar o contato.", category: "followup", priority: "normal" },
  { key: "followup_failed", label: "Follow-up não executado", description: "Um follow-up automático falhou.", category: "followup", priority: "high" },
  {
    key: "automation_error",
    label: "Erro de automação",
    description: "Uma automação falhou ao executar.",
    category: "system",
    priority: "urgent",
    module: "automations",
  },
  {
    key: "payment_status",
    label: "Pagamentos e cobrança",
    description: "Alterações de status financeiro do workspace.",
    category: "system",
    priority: "high",
    module: "finance",
  },
  { key: "system", label: "Alertas importantes", description: "Avisos gerais do Lead Flow.", category: "system", priority: "normal" },
  { key: "mention", label: "Menções", description: "Alguém mencionou você.", category: "system", priority: "normal" },
];

export const NOTIFICATION_TYPE_MAP = new Map(NOTIFICATION_TYPES.map((t) => [t.key, t]));

export function typeDef(key: string): NotificationTypeDef {
  return (
    NOTIFICATION_TYPE_MAP.get(key) ?? {
      key,
      label: key,
      description: "",
      category: "system",
      priority: "normal",
    }
  );
}

export const PRIORITY_LABEL: Record<NotificationPriority, string> = {
  low: "Baixa",
  normal: "Normal",
  high: "Alta",
  urgent: "Urgente",
};
