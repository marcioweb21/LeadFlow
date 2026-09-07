/**
 * Tipos compartilhados do construtor visual de formulários.
 * Mantém exatamente o mesmo formato já persistido em `quiz_questions` /
 * `quiz_options` — nenhuma mudança de banco é necessária.
 */

export type BuilderOption = { label: string; value: string; score: number; position: number };

export type BuilderQuestion = {
  type: string;
  label: string;
  description?: string | null;
  placeholder?: string | null;
  field_key?: string | null;
  required: boolean;
  position: number;
  config: Record<string, unknown>;
  logic: Record<string, unknown>;
  options: BuilderOption[];
};

export type QuestionTypeDef = { value: string; label: string; group: "resposta" | "escolha" | "conteudo" };

/** Tipos suportados. Os valores existentes (single, multiple, text…) nunca mudam. */
export const QUESTION_TYPES: QuestionTypeDef[] = [
  { value: "text", label: "Texto curto", group: "resposta" },
  { value: "textarea", label: "Texto longo", group: "resposta" },
  { value: "email", label: "E-mail", group: "resposta" },
  { value: "phone", label: "WhatsApp", group: "resposta" },
  { value: "number", label: "Número", group: "resposta" },
  { value: "single", label: "Seleção única", group: "escolha" },
  { value: "multiple", label: "Múltipla escolha", group: "escolha" },
  { value: "content", label: "Bloco de texto", group: "conteudo" },
];

export const typeLabel = (value: string) => QUESTION_TYPES.find((t) => t.value === value)?.label ?? value;

export const FIELD_KEY_OPTIONS = [
  { value: "", label: "Nenhum" },
  { value: "name", label: "Nome" },
  { value: "email", label: "E-mail" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "company", label: "Empresa" },
  { value: "instagram", label: "Instagram" },
];

export const hasChoices = (q: BuilderQuestion) => q.type === "single" || q.type === "multiple";

export const hasScore = (q: BuilderQuestion) => q.options.some((o) => Number(o.score) > 0);

export const hasLogic = (q: BuilderQuestion) =>
  Array.isArray((q.logic as { conditions?: unknown[] } | undefined)?.conditions) &&
  ((q.logic as { conditions: unknown[] }).conditions.length > 0);

/** Cria uma cópia independente da pergunta (sem reaproveitar nenhum id). */
export function duplicateQuestion(q: BuilderQuestion): BuilderQuestion {
  return {
    ...q,
    label: q.label ? `${q.label} — cópia` : q.label,
    config: JSON.parse(JSON.stringify(q.config ?? {})),
    logic: JSON.parse(JSON.stringify(q.logic ?? { conditions: [], mode: "all" })),
    options: q.options.map((o, i) => ({ ...o, position: i })),
  };
}

export function newQuestion(position: number, type = "single"): BuilderQuestion {
  if (type === "content") {
    return {
      type: "content",
      label: "",
      description: "",
      required: false,
      position,
      config: { bullets: [], footnote: "", ctaLabel: "Continuar" },
      logic: { conditions: [], mode: "all" },
      options: [],
    };
  }
  return {
    type,
    label: "",
    required: true,
    position,
    config: {},
    logic: { conditions: [], mode: "all" },
    options: type === "single" || type === "multiple" ? [{ label: "", value: "", score: 0, position: 0 }] : [],
  };
}
