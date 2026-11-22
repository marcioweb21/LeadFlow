/**
 * FlowClean — regras de negócio puras, compartilhadas por servidor e telas.
 * Nada aqui acessa banco ou rede.
 */

export type FcRole = "admin" | "manager" | "cleaner";
export const FC_ROLE_LABEL: Record<FcRole, string> = {
  admin: "Administrador",
  manager: "Gestor",
  cleaner: "Higienizador",
};

/** Status armazenados. `overdue` é derivado e nunca gravado. */
export type StoredStatus = "not_started" | "in_progress" | "postponed" | "finished";
export type ServiceStatus = StoredStatus | "overdue";

export const STATUS_META: Record<
  ServiceStatus,
  { label: string; badge: string; dot: string; bar: string }
> = {
  not_started: {
    label: "Não iniciado",
    badge: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
    dot: "bg-sky-500",
    bar: "border-l-sky-500",
  },
  in_progress: {
    label: "Em andamento",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    dot: "bg-amber-500",
    bar: "border-l-amber-500",
  },
  postponed: {
    label: "Adiado",
    badge: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
    dot: "bg-violet-500",
    bar: "border-l-violet-500",
  },
  finished: {
    label: "Finalizado",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    dot: "bg-emerald-500",
    bar: "border-l-emerald-500",
  },
  overdue: {
    label: "Em atraso",
    badge: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
    dot: "bg-red-500",
    bar: "border-l-red-500",
  },
};

export const ALL_STATUSES: ServiceStatus[] = [
  "not_started",
  "in_progress",
  "postponed",
  "finished",
  "overdue",
];

/**
 * Status efetivo de um serviço.
 *
 * - Finalizado nunca fica em atraso.
 * - Não iniciado / em andamento: em atraso quando o término previsto já passou.
 * - Adiado: a data do serviço é atualizada para a nova data ao adiar, então o
 *   atraso é sempre medido contra o agendamento vigente — nunca o anterior.
 *   Adiado sem nova data definida (`postponedWithoutDate`) não entra em atraso.
 */
export function effectiveStatus(
  row: { status: string; scheduled_end: string; postponed_without_date?: boolean },
  now: number = Date.now(),
): ServiceStatus {
  const status = row.status as StoredStatus;
  if (status === "finished") return "finished";
  if (status === "postponed" && row.postponed_without_date) return "postponed";
  if (new Date(row.scheduled_end).getTime() < now) return "overdue";
  return status;
}

/** Transições permitidas entre status armazenados. */
export const TRANSITIONS: Record<StoredStatus, StoredStatus[]> = {
  not_started: ["in_progress", "postponed"],
  in_progress: ["postponed", "finished"],
  postponed: ["in_progress", "not_started"],
  finished: ["in_progress"], // reabertura (somente admin/gestor)
};

export function canTransition(from: StoredStatus, to: StoredStatus, role: FcRole) {
  if (!TRANSITIONS[from].includes(to)) return false;
  if (from === "finished" && role === "cleaner") return false;
  return true;
}

export const DEFAULT_SERVICE_TYPES = [
  "Sofá",
  "Colchão",
  "Poltrona",
  "Cadeira",
  "Cabeceira",
  "Tapete",
  "Banco automotivo",
  "Outros",
];

export const DEFAULT_CHECKLIST: { stage: string; items: string[] }[] = [
  {
    stage: "Preparação",
    items: [
      "Confirmar chegada ao endereço",
      "Conferir os móveis que serão higienizados",
      "Avaliar as condições do estofado",
      "Registrar fotos do estado inicial",
      "Preparar equipamentos e produtos",
    ],
  },
  {
    stage: "Execução",
    items: [
      "Aspirar o estofado",
      "Aplicar produto adequado",
      "Realizar escovação",
      "Realizar extração",
      "Conferir o resultado da higienização",
    ],
  },
  {
    stage: "Finalização",
    items: [
      "Registrar fotos do resultado final",
      "Conferir a qualidade do serviço",
      "Organizar equipamentos",
      "Confirmar conclusão do atendimento",
    ],
  },
];

export const EVENT_LABEL: Record<string, string> = {
  created: "Serviço criado",
  status_changed: "Status alterado",
  rescheduled: "Data/horário alterado",
  cleaner_changed: "Responsável alterado",
  checklist_item: "Checklist",
  photo_added: "Foto adicionada",
  photo_removed: "Foto removida",
  note_added: "Observação adicionada",
  updated: "Dados atualizados",
};

export function statusLabel(value: string | null | undefined) {
  return value && value in STATUS_META ? STATUS_META[value as ServiceStatus].label : (value ?? "—");
}

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_MIME = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export function formatTimeRange(start: string, end: string) {
  const s = new Date(start);
  const e = new Date(end);
  const t = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${t(s)} às ${t(e)}`;
}

export function formatDate(value: string | null | undefined, opts?: Intl.DateTimeFormatOptions) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(
    "pt-BR",
    opts ?? { day: "2-digit", month: "2-digit", year: "numeric" },
  );
}

export function formatBRL(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(value),
  );
}
