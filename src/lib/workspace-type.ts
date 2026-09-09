/**
 * Camada de configuração por tipo de workspace.
 *
 * O Lead Flow é uma única aplicação. O tipo do workspace muda apenas
 * navegação, terminologia e sugestões de configuração:
 *  - `agency`   → experiência atual, para agências (padrão).
 *  - `business` → experiência empresarial genérica (clientes Veazzy e demais empresas).
 */

export type WorkspaceType = "agency" | "business";

export function normalizeWorkspaceType(value: unknown): WorkspaceType {
  return value === "business" ? "business" : "agency";
}

/** Segmentos sugeridos no primeiro acesso. Nunca limitam funcionalidades. */
export const SEGMENTS = [
  { key: "servicos", label: "Serviços" },
  { key: "floricultura", label: "Floricultura" },
  { key: "arborizacao", label: "Arborização" },
  { key: "paisagismo", label: "Paisagismo" },
  { key: "clinica", label: "Clínica" },
  { key: "odontologia", label: "Clínica odontológica" },
  { key: "hotelaria", label: "Hotelaria" },
  { key: "comercio", label: "Comércio" },
  { key: "alimentacao", label: "Alimentação" },
  { key: "imobiliaria", label: "Imobiliária" },
  { key: "consultoria", label: "Consultoria" },
  { key: "ecommerce", label: "E-commerce" },
  { key: "b2b", label: "Empresa B2B" },
  { key: "outro", label: "Outro" },
] as const;

export type SegmentKey = (typeof SEGMENTS)[number]["key"];

export function segmentLabel(key: string | null | undefined) {
  return SEGMENTS.find((s) => s.key === key)?.label ?? (key || "—");
}

/**
 * Modelos de pipeline sugeridos por segmento. O gestor aceita ou começa do zero;
 * as etapas continuam totalmente editáveis depois.
 */
export const SEGMENT_PIPELINE_TEMPLATES: Record<string, string[]> = {
  floricultura: ["Novo pedido", "Pagamento", "Produção", "Entrega", "Finalizado"],
  arborizacao: ["Novo lead", "Contato", "Visita técnica", "Orçamento", "Negociação", "Fechado"],
  paisagismo: ["Novo lead", "Contato", "Visita técnica", "Projeto", "Orçamento", "Fechado"],
  clinica: ["Novo lead", "Contato", "Avaliação", "Agendamento", "Procedimento", "Finalizado"],
  odontologia: ["Novo paciente", "Avaliação", "Orçamento", "Agendado", "Realizado"],
  hotelaria: ["Nova reserva", "Contato", "Proposta", "Confirmada", "Hospedado"],
  comercio: ["Novo lead", "Contato", "Orçamento", "Negociação", "Venda"],
  alimentacao: ["Novo pedido", "Confirmação", "Produção", "Entrega", "Finalizado"],
  imobiliaria: ["Novo lead", "Contato", "Visita", "Proposta", "Fechado"],
  consultoria: ["Novo lead", "Diagnóstico", "Proposta", "Negociação", "Contrato"],
  ecommerce: ["Novo pedido", "Pagamento", "Separação", "Envio", "Entregue"],
  b2b: ["Novo lead", "Qualificação", "Reunião", "Proposta", "Fechado"],
  servicos: ["Novo lead", "Contato realizado", "Orçamento", "Negociação", "Fechado"],
  outro: ["Novo lead", "Contato realizado", "Orçamento", "Negociação", "Fechado"],
};

export function pipelineTemplateFor(segment: string | null | undefined): string[] {
  return SEGMENT_PIPELINE_TEMPLATES[segment ?? "outro"] ?? SEGMENT_PIPELINE_TEMPLATES["outro"]!;
}

/** Termos que mudam entre as duas experiências. */
const TERMS: Record<WorkspaceType, Record<string, string>> = {
  agency: {
    clients: "Clientes",
    business: "Visão do Negócio",
    people: "Gestão de Pessoas",
    contracts: "Contratos e Serviços",
    funnel: "Funil comercial",
    home: "Central de Comando",
  },
  business: {
    clients: "Clientes",
    business: "Visão do Negócio",
    people: "Equipe",
    contracts: "Contratos",
    funnel: "Funil de vendas",
    home: "Painel do negócio",
  },
};

export function term(type: WorkspaceType, key: string): string {
  return TERMS[type][key] ?? key;
}

/** Situações possíveis de um acesso oficial Veazzy. */
export const VEAZZY_STATUS = [
  { key: "active", label: "Ativo" },
  { key: "suspended", label: "Suspenso" },
  { key: "expired", label: "Expirado" },
  { key: "cancelled", label: "Encerrado" },
] as const;

export type VeazzyStatus = (typeof VEAZZY_STATUS)[number]["key"];

export function veazzyStatusLabel(key: string | null | undefined) {
  return VEAZZY_STATUS.find((s) => s.key === key)?.label ?? (key || "—");
}

/** Texto do acesso oficial Veazzy — nunca usa a linguagem de conta de teste. */
export function veazzyAccessLabel(msLeft: number | null): string {
  if (msLeft == null) return "Acesso Cliente Oficial Veazzy";
  if (msLeft <= 0) return "Acesso encerrado — Cliente Oficial Veazzy";
  const hours = Math.floor(msLeft / 3600000);
  if (hours < 24) return `${Math.max(1, hours)} ${hours === 1 ? "hora" : "horas"} — Acesso Cliente Oficial Veazzy`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "dia" : "dias"} — Acesso Cliente Oficial Veazzy`;
}
