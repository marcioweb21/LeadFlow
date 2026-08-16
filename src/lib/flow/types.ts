/**
 * Modelo do construtor visual de funis (nova camada de edição).
 * Este modelo é independente das tabelas quiz_questions/quiz_options usadas
 * pelo quiz atualmente em produção — ele vive em quiz_flow_versions.doc.
 */

export type QuestionType =
  | "text"
  | "textarea"
  | "number"
  | "email"
  | "whatsapp"
  | "instagram"
  | "date"
  | "single"
  | "multiple"
  | "boolean"
  | "slider";

export const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: "text", label: "Texto" },
  { value: "textarea", label: "Texto longo" },
  { value: "number", label: "Número" },
  { value: "email", label: "E-mail" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "instagram", label: "Instagram" },
  { value: "date", label: "Data" },
  { value: "single", label: "Seleção única" },
  { value: "multiple", label: "Seleção múltipla" },
  { value: "boolean", label: "Sim/Não" },
  { value: "slider", label: "Slider" },
];

export const CLASSIFICATIONS = [
  "Qualificado",
  "Muito qualificado",
  "Em avaliação",
  "Sem orçamento",
  "Fora do perfil",
  "Baixa prioridade",
  "Follow-up",
] as const;

export type Operator =
  | "eq"
  | "neq"
  | "contains"
  | "not_contains"
  | "gt"
  | "lt"
  | "gte"
  | "lte"
  | "filled"
  | "empty";

export const OPERATORS: { value: Operator; label: string }[] = [
  { value: "eq", label: "Igual a" },
  { value: "neq", label: "Diferente de" },
  { value: "contains", label: "Contém" },
  { value: "not_contains", label: "Não contém" },
  { value: "gt", label: "Maior que" },
  { value: "lt", label: "Menor que" },
  { value: "gte", label: "Maior ou igual" },
  { value: "lte", label: "Menor ou igual" },
  { value: "filled", label: "Está preenchido" },
  { value: "empty", label: "Não está preenchido" },
];

export type Target = string | null; // id de bloco, "end" ou null (seguir adiante)

export interface AnswerOption {
  id: string;
  label: string;
  value: string;
  score: number;
  tag?: string | null | undefined;
  classification?: string | null | undefined;
  next?: Target | undefined;
}

interface BaseBlock {
  id: string;
  next?: Target | undefined;
  tag?: string | null | undefined;
  classification?: string | null | undefined;
  showCalendar?: boolean | null | undefined; // null = herdar, true/false = forçar
}

export interface QuestionBlock extends BaseBlock {
  kind: "question";
  key: string;
  label: string;
  description?: string | undefined;
  type: QuestionType;
  required: boolean;
  placeholder?: string | undefined;
  fieldKey?: string | null | undefined; // name / email / whatsapp / company / instagram
  options: AnswerOption[];
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
}

export interface ConditionRule {
  id: string;
  field: string;
  operator: Operator;
  value: string;
}

export interface ConditionBlock extends BaseBlock {
  kind: "condition";
  name: string;
  mode: "and" | "or";
  rules: ConditionRule[];
  thenNext?: Target | undefined;
  elseNext?: Target | undefined;
}

export interface MessageBlock extends BaseBlock {
  kind: "message";
  title: string;
  text: string;
  buttonLabel?: string | undefined;
  action: "next" | "calendar" | "end" | "redirect";
  redirectUrl?: string | undefined;
  imageUrl?: string | undefined;
  icon?: string | undefined;
}

export interface CalendarBlock extends BaseBlock {
  kind: "calendar";
  title: string;
  calendarSlug?: string | null | undefined;
}

export interface EndBlock extends BaseBlock {
  kind: "end";
  title: string;
  text?: string | undefined;
}

export interface IntegrationBlock extends BaseBlock {
  kind: "integration";
  name: string;
  action: string;
}

export type FlowBlock =
  | QuestionBlock
  | ConditionBlock
  | MessageBlock
  | CalendarBlock
  | EndBlock
  | IntegrationBlock;

export interface FlowStep {
  id: string;
  name: string;
  icon?: string | undefined;
  blocks: FlowBlock[];
}

export interface FlowDesign {
  logoUrl?: string | undefined;
  primary: string;
  background: string;
  surface: string;
  text: string;
  fontFamily: string;
  radius: number;
  spacing: number;
  showLogo: boolean;
  showProgress: boolean;
  showBack: boolean;
}

export interface FlowDoc {
  schema: 1;
  steps: FlowStep[];
  design: FlowDesign;
  settings: {
    calendarSlug?: string | null | undefined;
    calendarByDefault: boolean;
    finalTitle: string;
    finalText: string;
  };
  positions?: Record<string, { x: number; y: number }> | undefined;
}

export const DEFAULT_DESIGN: FlowDesign = {
  primary: "#2563eb",
  background: "#f5f7fb",
  surface: "#ffffff",
  text: "#0f172a",
  fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
  radius: 16,
  spacing: 24,
  showLogo: true,
  showProgress: true,
  showBack: true,
};

export function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyDoc(): FlowDoc {
  return {
    schema: 1,
    steps: [
      {
        id: uid("step"),
        name: "Etapa 1",
        icon: "MessageSquare",
        blocks: [],
      },
    ],
    design: { ...DEFAULT_DESIGN },
    settings: {
      calendarSlug: null,
      calendarByDefault: false,
      finalTitle: "Obrigado!",
      finalText: "Recebemos suas respostas. Em breve entraremos em contato.",
    },
  };
}

/** Achata todos os blocos do documento na ordem visual. */
export function flatBlocks(doc: FlowDoc): { block: FlowBlock; step: FlowStep; index: number }[] {
  const out: { block: FlowBlock; step: FlowStep; index: number }[] = [];
  let i = 0;
  for (const step of doc.steps) for (const block of step.blocks) out.push({ block, step, index: i++ });
  return out;
}

export function findBlock(doc: FlowDoc, id: string) {
  return flatBlocks(doc).find((b) => b.block.id === id) ?? null;
}

export function blockTitle(block: FlowBlock): string {
  switch (block.kind) {
    case "question":
      return block.label || "Pergunta sem título";
    case "condition":
      return block.name || "Condição";
    case "message":
      return block.title || "Mensagem";
    case "calendar":
      return block.title || "Agendar reunião";
    case "end":
      return block.title || "Finalizar";
    case "integration":
      return block.name || "Integração";
  }
}

export const BLOCK_LABELS: Record<FlowBlock["kind"], string> = {
  question: "Pergunta",
  condition: "Condição",
  message: "Mensagem",
  calendar: "Calendário",
  end: "Finalização",
  integration: "Integração",
};

export function newBlock(kind: FlowBlock["kind"]): FlowBlock {
  switch (kind) {
    case "question":
      return {
        id: uid("question"),
        kind: "question",
        key: uid("q"),
        label: "Nova pergunta",
        type: "single",
        required: true,
        options: [
          { id: uid("answer"), label: "Sim", value: "sim", score: 10 },
          { id: uid("answer"), label: "Não", value: "nao", score: 0 },
        ],
        showCalendar: null,
      };
    case "condition":
      return {
        id: uid("condition"),
        kind: "condition",
        name: "Nova condição",
        mode: "and",
        rules: [{ id: uid("rule"), field: "", operator: "eq", value: "" }],
        showCalendar: null,
      };
    case "message":
      return {
        id: uid("message"),
        kind: "message",
        title: "Mensagem",
        text: "",
        action: "next",
        buttonLabel: "Continuar",
        showCalendar: null,
      };
    case "calendar":
      return { id: uid("calendar"), kind: "calendar", title: "Agendar reunião", showCalendar: true };
    case "end":
      return { id: uid("end"), kind: "end", title: "Finalizar", text: "" };
    case "integration":
      return { id: uid("integration"), kind: "integration", name: "Integração", action: "webhook" };
  }
}

/** Duplica um bloco gerando novos identificadores internos. */
export function duplicateBlock(block: FlowBlock): FlowBlock {
  const copy: FlowBlock = JSON.parse(JSON.stringify(block));
  copy.id = uid(block.kind);
  if (copy.kind === "question") {
    copy.key = uid("q");
    copy.options = copy.options.map((o) => ({ ...o, id: uid("answer") }));
  }
  if (copy.kind === "condition") copy.rules = copy.rules.map((r) => ({ ...r, id: uid("rule") }));
  return copy;
}

/** Converte o quiz atual (perguntas do banco) em um rascunho inicial. */
export function docFromQuestions(
  questions: {
    id: string;
    type: string;
    label: string;
    description?: string | null | undefined;
    placeholder?: string | null | undefined;
    field_key?: string | null | undefined;
    required: boolean;
    config?: Record<string, unknown> | null | undefined;
    options?: { id: string; label: string; value: string; score: number }[] | undefined;
  }[],
  settings: Record<string, unknown> = {},
): FlowDoc {
  const doc = emptyDoc();
  doc.steps = [];
  const typeMap: Record<string, QuestionType> = {
    text: "text",
    textarea: "textarea",
    long_text: "textarea",
    number: "number",
    email: "email",
    whatsapp: "whatsapp",
    phone: "whatsapp",
    instagram: "instagram",
    date: "date",
    single: "single",
    single_choice: "single",
    choice: "single",
    multiple: "multiple",
    multi_choice: "multiple",
    boolean: "boolean",
    slider: "slider",
  };

  questions.forEach((q, i) => {
    if (q.type === "content") {
      doc.steps.push({
        id: uid("step"),
        name: `Etapa ${i + 1} — Conteúdo`,
        blocks: [
          {
            id: uid("message"),
            kind: "message",
            title: q.label || "Mensagem",
            text: String((q.config as any)?.html ?? q.description ?? ""),
            action: "next",
            buttonLabel: "Continuar",
            showCalendar: null,
          },
        ],
      });
      return;
    }
    doc.steps.push({
      id: uid("step"),
      name: `Etapa ${i + 1} — ${q.label?.slice(0, 28) || "Pergunta"}`,
      blocks: [
        {
          id: uid("question"),
          kind: "question",
          key: q.field_key || uid("q"),
          label: q.label,
          description: q.description ?? undefined,
          placeholder: q.placeholder ?? undefined,
          fieldKey: q.field_key ?? null,
          type: typeMap[q.type] ?? "text",
          required: !!q.required,
          options: (q.options ?? []).map((o) => ({
            id: uid("answer"),
            label: o.label,
            value: o.value || o.label,
            score: o.score ?? 0,
          })),
          showCalendar: null,
        },
      ],
    });
  });

  if (!doc.steps.length) doc.steps = emptyDoc().steps;
  doc.steps.push({
    id: uid("step"),
    name: "Etapa Final",
    blocks: [{ id: uid("end"), kind: "end", title: String((settings as any).resultTitle ?? "Obrigado!"), text: String((settings as any).resultText ?? "") }],
  });
  doc.settings.finalTitle = String((settings as any).resultTitle ?? "Obrigado!");
  doc.settings.finalText = String((settings as any).resultText ?? "");
  doc.settings.calendarSlug = ((settings as any).calendarSlug as string) ?? null;
  doc.settings.calendarByDefault = !!(settings as any).schedulingEnabled;
  return doc;
}
