export type StageKey =
  | "entrada"
  | "em_contato"
  | "qualificado"
  | "agendado"
  | "confirmado"
  | "reuniao_realizada"
  | "proposta"
  | "negociacao"
  | "ganho"
  | "perdido"
  | "no_show";

export const DEFAULT_STAGES: { key: StageKey; name: string; color: string }[] = [
  { key: "entrada", name: "Entrada", color: "slate" },
  { key: "em_contato", name: "Em contato", color: "sky" },
  { key: "qualificado", name: "Qualificado", color: "cyan" },
  { key: "agendado", name: "Agendado", color: "teal" },
  { key: "confirmado", name: "Confirmado", color: "emerald" },
  { key: "reuniao_realizada", name: "Reunião realizada", color: "green" },
  { key: "proposta", name: "Proposta", color: "amber" },
  { key: "negociacao", name: "Negociação", color: "orange" },
  { key: "ganho", name: "Ganho", color: "emerald" },
  { key: "perdido", name: "Perdido", color: "rose" },
  { key: "no_show", name: "No-show", color: "rose" },
];

export const DEFAULT_LOSS_REASONS = [
  "Sem orçamento",
  "Não respondeu",
  "Não compareceu",
  "Sem perfil",
  "Já trabalha com outra agência",
  "Momento inadequado",
  "Serviço não atende necessidade",
  "Concorrente",
  "Outro",
];

export const STAGE_DOT: Record<string, string> = {
  slate: "bg-slate-400",
  sky: "bg-sky-500",
  cyan: "bg-cyan-500",
  teal: "bg-teal-500",
  emerald: "bg-emerald-500",
  green: "bg-green-500",
  amber: "bg-amber-500",
  orange: "bg-orange-500",
  rose: "bg-rose-500",
};

/** Cor visual de cada etapa conforme a referência do Kanban. */
export const STAGE_KEY_DOT: Record<string, string> = {
  entrada: "bg-blue-500",
  em_contato: "bg-sky-500",
  qualificado: "bg-blue-600",
  agendado: "bg-emerald-500",
  confirmado: "bg-emerald-500",
  reuniao_realizada: "bg-emerald-500",
  proposta: "bg-amber-500",
  negociacao: "bg-orange-500",
  ganho: "bg-green-500",
  perdido: "bg-red-500",
  no_show: "bg-red-500",
};

export const STAGE_KEY_BORDER: Record<string, string> = {
  entrada: "border-l-blue-500",
  em_contato: "border-l-sky-500",
  qualificado: "border-l-blue-600",
  agendado: "border-l-emerald-500",
  confirmado: "border-l-emerald-500",
  reuniao_realizada: "border-l-emerald-500",
  proposta: "border-l-amber-500",
  negociacao: "border-l-orange-500",
  ganho: "border-l-green-500",
  perdido: "border-l-red-500",
  no_show: "border-l-red-500",
};

export function stageDot(key: string | null | undefined, color?: string | null) {
  return STAGE_KEY_DOT[key ?? ""] ?? STAGE_DOT[color ?? "slate"] ?? "bg-slate-400";
}

export function stageBorder(key: string | null | undefined) {
  return STAGE_KEY_BORDER[key ?? ""] ?? "border-l-slate-300";
}


export type Priority = "overdue" | "now" | "today" | "upcoming" | "none";

export const PRIORITY_META: Record<Priority, { label: string; dot: string; text: string; rank: number }> = {
  overdue: { label: "Atrasado", dot: "bg-rose-500", text: "text-rose-600", rank: 0 },
  now: { label: "Agora", dot: "bg-orange-500", text: "text-orange-600", rank: 1 },
  today: { label: "Hoje", dot: "bg-amber-500", text: "text-amber-600", rank: 2 },
  upcoming: { label: "Próximo", dot: "bg-emerald-500", text: "text-emerald-600", rank: 3 },
  none: { label: "Sem ação", dot: "bg-slate-300", text: "text-muted-foreground", rank: 4 },
};

export function getPriority(dueAt: string | null | undefined, now = new Date()): Priority {
  if (!dueAt) return "none";
  const due = new Date(dueAt).getTime();
  const diff = due - now.getTime();
  if (diff < 0) return "overdue";
  if (diff <= 60 * 60 * 1000) return "now";
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);
  if (due <= endOfDay.getTime()) return "today";
  return "upcoming";
}

/** Regras automáticas aplicadas quando um lead entra numa etapa. */
export function stageAutomation(stageKey: string): {
  nextAction: string | null;
  taskTitle: string | null;
  taskType: string;
  dueInMinutes: number;
} | null {
  switch (stageKey) {
    case "entrada":
      return { nextAction: "📲 Entrar em contato", taskTitle: "Entrar em contato com o lead", taskType: "contact", dueInMinutes: 15 };
    case "em_contato":
      return { nextAction: "📲 Fazer follow-up", taskTitle: "Follow-up do primeiro contato", taskType: "follow_up", dueInMinutes: 60 * 24 };
    case "qualificado":
      return { nextAction: "📅 Convidar para reunião", taskTitle: "Convidar lead para reunião", taskType: "schedule", dueInMinutes: 60 * 4 };
    case "agendado":
      return { nextAction: "📲 Confirmar reunião", taskTitle: "Confirmar reunião com o lead", taskType: "confirm", dueInMinutes: 60 * 3 };
    case "confirmado":
      return { nextAction: "🔔 Enviar lembrete", taskTitle: "Enviar lembrete da reunião", taskType: "reminder", dueInMinutes: 60 * 2 };
    case "reuniao_realizada":
      return { nextAction: "📄 Preparar proposta", taskTitle: "Preparar e enviar proposta", taskType: "proposal", dueInMinutes: 60 * 24 };
    case "proposta":
      return { nextAction: "📲 Fazer follow-up da proposta", taskTitle: "Follow-up da proposta enviada", taskType: "follow_up", dueInMinutes: 60 * 48 };
    case "negociacao":
      return { nextAction: "🤝 Avançar negociação", taskTitle: "Retomar negociação", taskType: "follow_up", dueInMinutes: 60 * 24 };
    case "no_show":
      return { nextAction: "📲 Remarcar reunião", taskTitle: "Entrar em contato para remarcar", taskType: "reschedule", dueInMinutes: 30 };
    default:
      return null;
  }
}

export function classify(score: number, ranges: { label: string; min: number; max: number }[]): string {
  const found = ranges.find((r) => score >= r.min && score <= r.max);
  return found?.label ?? "Não classificado";
}

export function stageForClassification(label: string): StageKey {
  const l = label.toLowerCase();
  if (l.includes("altamente")) return "qualificado";
  return "entrada";
}
