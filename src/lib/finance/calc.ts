/** Definições e regras determinísticas da camada de gestão (Etapa 3). Client-safe. */

export type PeriodKey = "this_month" | "last_month" | "3m" | "6m" | "12m" | "quarter" | "year" | "custom";

export const BUSINESS_PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "this_month", label: "Este mês" },
  { key: "3m", label: "3 meses" },
  { key: "6m", label: "6 meses" },
  { key: "12m", label: "12 meses" },
  { key: "custom", label: "Personalizado" },
];

export const FINANCE_PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "this_month", label: "Este mês" },
  { key: "last_month", label: "Último mês" },
  { key: "quarter", label: "Trimestre" },
  { key: "year", label: "Ano" },
  { key: "custom", label: "Personalizado" },
];

export const ENTRY_STATUS: Record<string, { label: string; tone: "ok" | "warn" | "danger" | "muted" | "info" }> = {
  awaiting_approval: { label: "Em aprovação", tone: "info" },
  pending: { label: "Pendente", tone: "warn" },
  paid: { label: "Pago", tone: "ok" },
  cancelled: { label: "Cancelado", tone: "muted" },
};

export const RECURRENCES: { value: string; label: string; monthlyFactor: number }[] = [
  { value: "monthly", label: "Mensal", monthlyFactor: 1 },
  { value: "quarterly", label: "Trimestral", monthlyFactor: 1 / 3 },
  { value: "yearly", label: "Anual", monthlyFactor: 1 / 12 },
];

export const CHURN_REASONS = [
  "Preço",
  "Resultado",
  "Atendimento",
  "Mudança interna do cliente",
  "Concorrente",
  "Pausa financeira",
  "Fim do projeto",
  "Cliente não respondeu",
  "Outro",
];

/** Pesos do Indicador de Risco (regras objetivas, sem IA). */
export const RISK_RULES = {
  overdueInvoice: 40,
  lateProject: 20,
  lateTasks: 15,
  noInteraction: 15,
  cancellationRequested: 100,
} as const;

export const RISK_LEVELS = [
  { key: "low", label: "Saudável", max: 20 },
  { key: "medium", label: "Atenção", max: 50 },
  { key: "high", label: "Alto risco", max: Infinity },
] as const;

export function riskLevel(score: number) {
  return RISK_LEVELS.find((l) => score <= l.max) ?? RISK_LEVELS[2];
}

export function monthlyValue(value: number, recurrence: string | null | undefined) {
  const found = RECURRENCES.find((r) => r.value === (recurrence ?? "monthly"));
  return value * (found?.monthlyFactor ?? 1);
}

export function brl(value: number | null | undefined) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value ?? 0));
}

/** Abreviação para cards; o valor completo deve ir no tooltip. */
export function brlShort(value: number | null | undefined) {
  const n = Number(value ?? 0);
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `R$ ${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (abs >= 10_000) return `R$ ${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return brl(n);
}

export function pct(value: number | null | undefined, digits = 1) {
  return `${Number(value ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: digits })}%`;
}

export function variation(current: number, previous: number) {
  if (!previous) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function monthLabel(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(iso));
}

export function daysBetween(from: string | Date, to: string | Date = new Date()) {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  return Math.floor((b - a) / 86400000);
}
