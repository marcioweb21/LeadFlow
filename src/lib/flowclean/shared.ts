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
  "Higienização",
  "Impermeabilização",
  "Retirada/devolução de tapete",
  "Retoque",
];

/** Um serviço dentro do atendimento (um atendimento pode ter vários). */
export type ServiceItem = { type_id: string | null; name: string; price: number | null };

/** Formata telefone brasileiro enquanto digita: (99) 9999-9999 ou (99) 99999-9999. */
export function formatPhoneBR(value: string) {
  const d = value
    .replace(/\D/g, "")
    .replace(/^55(?=\d{10,11}$)/, "")
    .slice(0, 11);
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  if (rest.length <= 4) return `(${ddd}) ${rest}`;
  const split = rest.length === 9 ? 5 : 4;
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}

/** Link do Google Maps colado pelo usuário (maps.app.goo.gl, goo.gl/maps, google.com/maps). */
export function isGoogleMapsLink(value: string) {
  try {
    const u = new URL(value.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.replace(/^www\./, "");
    return (
      host === "maps.app.goo.gl" ||
      (host === "goo.gl" && u.pathname.startsWith("/maps")) ||
      host === "maps.google.com" ||
      (/^google\.[a-z.]+$/.test(host) && u.pathname.startsWith("/maps"))
    );
  } catch {
    return false;
  }
}

/** Extrai o primeiro link de um texto colado (o "Compartilhar" do Maps cola nome + link). */
export function extractUrl(value: string) {
  return value.match(/https?:\/\/\S+/)?.[0] ?? value.trim();
}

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

/* ----------------------------- CPF ----------------------------- */

/** Só os dígitos do texto (aceita "123.456.789-09"). */
export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

/** Valida o CPF pelos dois dígitos verificadores. */
export function isValidCpf(value: string) {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digit(9) === Number(d[9]) && digit(10) === Number(d[10]);
}

/** CPF salvo como 11 dígitos; vazio vira null. Valor inválido é recusado. */
export function normalizeCpf(value: string | null | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  if (!isValidCpf(raw)) throw new Error("CPF inválido.");
  return onlyDigits(raw);
}

/** 12345678909 → 123.456.789-09 (parcial enquanto digita). */
export function formatCpf(value: string | null | undefined) {
  const d = onlyDigits(value ?? "").slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}
