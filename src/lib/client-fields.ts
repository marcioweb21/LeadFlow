/**
 * Definições client-safe dos campos e colunas personalizadas das listas do
 * espaço do cliente. Usado tanto pela tabela quanto pelos painéis de config.
 */

export type FieldType =
  | "text"
  | "long_text"
  | "number"
  | "date"
  | "select"
  | "multi_select"
  | "people"
  | "email"
  | "phone"
  | "url"
  | "file"
  | "money"
  | "checkbox"
  | "progress"
  | "rating"
  | "formula"
  | "relationship"
  | "tasks"
  | "location"
  | "signature";

export const FIELD_TYPES: { key: FieldType; label: string; hint: string }[] = [
  { key: "text", label: "Texto", hint: "Uma linha" },
  { key: "long_text", label: "Texto longo", hint: "Parágrafos" },
  { key: "number", label: "Número", hint: "Valores numéricos" },
  { key: "date", label: "Data", hint: "Dia/mês/ano" },
  { key: "select", label: "Seleção", hint: "Uma opção" },
  { key: "multi_select", label: "Seleção múltipla", hint: "Várias opções" },
  { key: "people", label: "Pessoas", hint: "Membro do workspace" },
  { key: "email", label: "E-mail", hint: "Endereço de e-mail" },
  { key: "phone", label: "Telefone", hint: "Contato" },
  { key: "url", label: "URL / Site", hint: "Link clicável" },
  { key: "file", label: "Arquivo", hint: "Link do arquivo" },
  { key: "money", label: "Dinheiro", hint: "Valor monetário" },
  { key: "checkbox", label: "Checkbox", hint: "Sim ou não" },
  { key: "progress", label: "Progresso", hint: "0 a 100%" },
  { key: "rating", label: "Avaliação", hint: "1 a 5 estrelas" },
  { key: "formula", label: "Fórmula", hint: "Somente leitura" },
  { key: "relationship", label: "Relacionamento", hint: "Referência livre" },
  { key: "tasks", label: "Tarefas", hint: "Tarefas relacionadas" },
  { key: "location", label: "Localização", hint: "Endereço" },
  { key: "signature", label: "Assinatura", hint: "Nome de quem assinou" },
];

export function fieldTypeLabel(type: string) {
  return FIELD_TYPES.find((t) => t.key === type)?.label ?? "Texto";
}

/** Colunas nativas da tarefa que podem ser exibidas na tabela. */
export const BUILTIN_COLUMNS = [
  { key: "status", label: "Status" },
  { key: "assignee", label: "Responsável" },
  { key: "due_date", label: "Data de vencimento" },
  { key: "priority", label: "Prioridade" },
  { key: "labels", label: "Etiquetas" },
  { key: "drive_url", label: "Drive" },
] as const;

export type BuiltinKey = (typeof BUILTIN_COLUMNS)[number]["key"];

export const DEFAULT_COLUMN_KEYS: BuiltinKey[] = ["status", "due_date", "assignee", "priority"];

export function builtinLabel(key: string) {
  return BUILTIN_COLUMNS.find((c) => c.key === key)?.label ?? key;
}

export type FieldValue = string | number | boolean | string[] | null;
export type FieldConfig = Record<string, FieldValue>;

export type ListColumn = {
  id: string;
  source: "builtin" | "custom";
  fieldKey: string | null;
  fieldId: string | null;
  name: string;
  type: FieldType | "builtin";
  config: FieldConfig;
  position: number;
  visible: boolean;
};

export type ClientField = {
  id: string;
  name: string;
  type: FieldType;
  config: FieldConfig;
};

export const CURRENCIES = [
  { key: "BRL", label: "R$ (Real)" },
  { key: "USD", label: "US$ (Dólar)" },
  { key: "EUR", label: "€ (Euro)" },
];

export function formatMoney(value: FieldValue, currency = "BRL") {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(n);
}

/** Exibe apenas o domínio do link, mantendo a URL completa no href/title. */
export function prettyUrl(value: FieldValue) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  try {
    return new URL(raw.startsWith("http") ? raw : `https://${raw}`).hostname.replace(/^www\./, "");
  } catch {
    return raw.length > 28 ? `${raw.slice(0, 28)}…` : raw;
  }
}

export function withProtocol(value: FieldValue) {
  const raw = String(value ?? "").trim();
  return raw.startsWith("http") ? raw : `https://${raw}`;
}

/** Texto curto para exibir um valor em contexto compacto. */
export function fieldPreview(type: string, value: FieldValue, config: FieldConfig = {}) {
  if (value === null || value === undefined || value === "") return "—";
  switch (type) {
    case "money":
      return formatMoney(value, (config["currency"] as string) ?? "BRL");
    case "url":
    case "file":
      return prettyUrl(value);
    case "checkbox":
      return value ? "Sim" : "Não";
    case "progress":
      return `${Number(value)}%`;
    case "rating":
      return "★".repeat(Math.max(0, Math.min(5, Number(value) || 0)));
    case "multi_select":
      return Array.isArray(value) ? value.join(", ") : String(value);
    case "date":
      return new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR");
    default:
      return String(value);
  }
}
