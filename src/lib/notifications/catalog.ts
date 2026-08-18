/** Catálogo de notificações — compartilhado entre servidor e interface. */

export type NotifRole = "sdr" | "closer" | "manager" | "ceo" | "admin" | "viewer";
export type NotifPriority = "critical" | "warning" | "upcoming" | "info";
export type NotifCategory = "leads" | "tarefas" | "followup" | "performance" | "vendas" | "operacao";

export type NotifTypeDef = {
  type: string;
  label: string;
  description: string;
  category: NotifCategory;
  priority: NotifPriority;
  /** Funções para as quais o Modo Inteligente ativa este tipo por padrão. */
  smartRoles: NotifRole[];
  /** Funções autorizadas a receber (permissão). */
  allowedRoles: NotifRole[];
  defaultCooldown: number;
};

export const NOTIFICATION_TYPES: NotifTypeDef[] = [
  // ---- Leads
  {
    type: "lead_assigned",
    label: "Novo lead atribuído",
    description: "Um lead entrou no seu atendimento.",
    category: "leads",
    priority: "info",
    smartRoles: ["sdr", "closer", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 5,
  },
  {
    type: "lead_unattended",
    label: "Lead sem atendimento",
    description: "Lead aguardando primeiro contato além do SLA.",
    category: "leads",
    priority: "critical",
    smartRoles: ["sdr", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 60,
  },
  {
    type: "lead_hot",
    label: "Lead quente",
    description: "Lead com alta pontuação aguardando atendimento.",
    category: "leads",
    priority: "warning",
    smartRoles: ["sdr", "closer", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 120,
  },
  {
    type: "team_new_leads",
    label: "Todos os novos leads da equipe",
    description: "Volume de leads que entrou na operação.",
    category: "leads",
    priority: "info",
    smartRoles: ["manager", "ceo", "admin"],
    allowedRoles: ["manager", "ceo", "admin"],
    defaultCooldown: 120,
  },
  // ---- Tarefas
  {
    type: "task_next",
    label: "Próxima tarefa",
    description: "Tarefa vencendo nos próximos minutos.",
    category: "tarefas",
    priority: "upcoming",
    smartRoles: ["sdr", "closer", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 60,
  },
  {
    type: "task_overdue",
    label: "Tarefa atrasada",
    description: "Tarefas vencidas aguardando conclusão.",
    category: "tarefas",
    priority: "critical",
    smartRoles: ["sdr", "closer", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 180,
  },
  {
    type: "task_daily_digest",
    label: "Resumo diário de tarefas",
    description: "Panorama do seu dia pela manhã.",
    category: "tarefas",
    priority: "info",
    smartRoles: [],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 720,
  },
  // ---- Follow-up
  {
    type: "followup_due",
    label: "Follow-up pendente",
    description: "Contatos para retomar hoje.",
    category: "followup",
    priority: "upcoming",
    smartRoles: ["sdr", "closer", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 240,
  },
  {
    type: "followup_overdue",
    label: "Follow-up atrasado",
    description: "Retomadas que passaram do prazo.",
    category: "followup",
    priority: "warning",
    smartRoles: ["sdr", "closer", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 240,
  },
  // ---- Closer
  {
    type: "opportunity_ready",
    label: "Oportunidade qualificada",
    description: "Lead qualificado pronto para avançar.",
    category: "vendas",
    priority: "warning",
    smartRoles: ["closer", "admin"],
    allowedRoles: ["closer", "manager", "ceo", "admin", "sdr"],
    defaultCooldown: 30,
  },
  {
    type: "meeting_soon",
    label: "Reunião próxima",
    description: "Reunião começando em breve.",
    category: "vendas",
    priority: "upcoming",
    smartRoles: ["closer", "sdr", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 30,
  },
  {
    type: "opportunity_stalled",
    label: "Oportunidade parada",
    description: "Negociação sem movimentação.",
    category: "vendas",
    priority: "warning",
    smartRoles: ["closer", "manager", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 720,
  },
  {
    type: "sale_won",
    label: "Venda realizada",
    description: "Contrato fechado.",
    category: "vendas",
    priority: "info",
    smartRoles: ["closer", "manager", "ceo", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 0,
  },
  // ---- Gestor
  {
    type: "team_unattended",
    label: "Leads sem atendimento no time",
    description: "Gargalo de atendimento da equipe.",
    category: "operacao",
    priority: "critical",
    smartRoles: ["manager", "admin"],
    allowedRoles: ["manager", "ceo", "admin"],
    defaultCooldown: 120,
  },
  {
    type: "team_tasks_overdue",
    label: "Tarefas atrasadas do time",
    description: "Volume de tarefas vencidas na equipe.",
    category: "operacao",
    priority: "critical",
    smartRoles: ["manager", "admin"],
    allowedRoles: ["manager", "ceo", "admin"],
    defaultCooldown: 240,
  },
  {
    type: "team_stalled",
    label: "Oportunidades paradas do time",
    description: "Negociações sem movimentação há mais de 48h.",
    category: "operacao",
    priority: "warning",
    smartRoles: ["manager", "admin"],
    allowedRoles: ["manager", "ceo", "admin"],
    defaultCooldown: 720,
  },
  {
    type: "team_volume_spike",
    label: "Alto volume de leads",
    description: "Operação acelerou nas últimas horas.",
    category: "operacao",
    priority: "info",
    smartRoles: ["manager", "admin"],
    allowedRoles: ["manager", "ceo", "admin"],
    defaultCooldown: 240,
  },
  {
    type: "conversion_drop",
    label: "Queda de conversão",
    description: "Conversão abaixo do esperado.",
    category: "performance",
    priority: "warning",
    smartRoles: ["manager", "ceo", "admin"],
    allowedRoles: ["manager", "ceo", "admin"],
    defaultCooldown: 1440,
  },
  // ---- CEO
  {
    type: "revenue_today",
    label: "Vendas do dia",
    description: "Receita fechada pela operação.",
    category: "performance",
    priority: "info",
    smartRoles: ["ceo", "admin"],
    allowedRoles: ["manager", "ceo", "admin"],
    defaultCooldown: 720,
  },
  {
    type: "goal_reached",
    label: "Meta batida",
    description: "Meta atingida por você ou pelo time.",
    category: "performance",
    priority: "info",
    smartRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 1440,
  },
  {
    type: "operation_anomaly",
    label: "Anomalia na operação",
    description: "Comportamento fora do padrão detectado.",
    category: "operacao",
    priority: "critical",
    smartRoles: ["ceo", "manager", "admin"],
    allowedRoles: ["manager", "ceo", "admin"],
    defaultCooldown: 720,
  },
  // ---- Reconhecimento
  {
    type: "positive_streak",
    label: "Reconhecimento de performance",
    description: "Boas sequências e conquistas suas.",
    category: "performance",
    priority: "info",
    smartRoles: ["sdr", "closer", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 1440,
  },
  // ---- Agrupamento e resumo
  {
    type: "grouped_activity",
    label: "Movimentos agrupados",
    description: "Vários eventos semelhantes reunidos em um aviso.",
    category: "operacao",
    priority: "info",
    smartRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 30,
  },
  {
    type: "daily_summary",
    label: "Resumo diário",
    description: "Um único resumo com o panorama do dia.",
    category: "performance",
    priority: "info",
    smartRoles: [],
    allowedRoles: ["sdr", "closer", "manager", "ceo", "admin"],
    defaultCooldown: 720,
  },
];

export const TYPE_BY_KEY = new Map(NOTIFICATION_TYPES.map((t) => [t.type, t]));

export const CATEGORY_LABEL: Record<NotifCategory, string> = {
  leads: "Leads",
  tarefas: "Tarefas",
  followup: "Follow-up",
  performance: "Performance",
  vendas: "Vendas",
  operacao: "Operação",
};

export const PRIORITY_META: Record<NotifPriority, { label: string; dot: string; chip: string }> = {
  critical: { label: "Crítico", dot: "bg-red-500", chip: "bg-red-500/10 text-red-600 dark:text-red-400" },
  warning: { label: "Atenção", dot: "bg-orange-500", chip: "bg-orange-500/10 text-orange-600 dark:text-orange-400" },
  upcoming: { label: "Próximo", dot: "bg-yellow-500", chip: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400" },
  info: { label: "Informativo", dot: "bg-emerald-500", chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
};

export function smartDefaultsFor(role: NotifRole) {
  return NOTIFICATION_TYPES.filter((t) => t.allowedRoles.includes(role) && t.smartRoles.includes(role)).map((t) => t.type);
}

export function typesFor(role: NotifRole) {
  return NOTIFICATION_TYPES.filter((t) => t.allowedRoles.includes(role));
}
