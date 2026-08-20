/**
 * Catálogo de eventos Meta suportados pela configuração de Pipeline.
 * Estrutura preparada para expansão: basta adicionar uma entrada aqui.
 */

export type MetaEventDef = {
  name: string;
  label: string;
  /** Evento monetário: exibe valor e moeda na configuração. */
  monetary?: boolean;
};

export const META_EVENTS: MetaEventDef[] = [
  { name: "Lead", label: "Lead" },
  { name: "QualifiedLead", label: "QualifiedLead" },
  { name: "Schedule", label: "Schedule" },
  { name: "Purchase", label: "Purchase", monetary: true },
];

export function isMonetaryEvent(name: string) {
  return META_EVENTS.find((e) => e.name === name)?.monetary === true;
}

/** Modo de valor de um evento de conversão. */
export type ValueMode = "none" | "deal" | "fixed";

export const VALUE_MODE_LABEL: Record<ValueMode, string> = {
  none: "Sem valor",
  deal: "Valor do negócio",
  fixed: "Valor fixo",
};

/** Sugestões usadas ao criar a configuração padrão de uma pipeline. */
export const DEFAULT_STAGE_EVENTS: { stageKeys: string[]; event: string; valueMode: ValueMode }[] = [
  { stageKeys: ["entrada", "novo_lead", "novo"], event: "Lead", valueMode: "none" },
  { stageKeys: ["qualificado"], event: "QualifiedLead", valueMode: "none" },
  { stageKeys: ["agendado", "reuniao_agendada"], event: "Schedule", valueMode: "none" },
  { stageKeys: ["ganho", "venda"], event: "Purchase", valueMode: "deal" },
];
