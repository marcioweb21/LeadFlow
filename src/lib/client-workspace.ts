/**
 * Definições compartilhadas (client-safe) do ambiente operacional por cliente.
 * Templates de esteiras, prioridades e helpers de exibição.
 */

export type PipelineTemplateKey =
  | "blank"
  | "criativos"
  | "copy"
  | "gestao_criativos"
  | "videos"
  | "conteudo"
  | "estrategia";

export type PipelineTemplate = {
  key: PipelineTemplateKey;
  label: string;
  icon: string;
  columns: string[];
};

export const PIPELINE_TEMPLATES: PipelineTemplate[] = [
  { key: "blank", label: "Começar do zero", icon: "Layers", columns: ["A fazer", "Em produção", "Concluído"] },
  {
    key: "criativos",
    label: "Edição de Criativos",
    icon: "Palette",
    columns: ["A fazer", "Em produção", "Revisão", "Aprovação", "Aprovado", "Publicado"],
  },
  {
    key: "copy",
    label: "Copy",
    icon: "PenLine",
    columns: ["Briefing", "Em produção", "Revisão", "Aprovação", "Aprovada", "Utilizada"],
  },
  {
    key: "gestao_criativos",
    label: "Gestão de Criativos",
    icon: "BarChart3",
    columns: ["Ideia", "Planejado", "Em produção", "Pronto", "Em teste", "Validado", "Escala", "Pausado"],
  },
  {
    key: "videos",
    label: "Vídeos",
    icon: "Video",
    columns: ["Briefing", "Roteiro", "Gravação", "Edição", "Revisão", "Aprovação", "Finalizado"],
  },
  {
    key: "conteudo",
    label: "Conteúdo",
    icon: "FileText",
    columns: ["Pauta", "Produção", "Revisão", "Agendado", "Publicado"],
  },
  {
    key: "estrategia",
    label: "Estratégia",
    icon: "Target",
    columns: ["Backlog", "Em estudo", "Proposta", "Em execução", "Concluído"],
  },
];

/** Esteiras criadas quando o cliente nasce com o template operacional padrão. */
export const DEFAULT_CLIENT_TEMPLATE: PipelineTemplateKey[] = ["criativos", "copy", "gestao_criativos", "videos"];

export const PRIORITIES = [
  { key: "low", label: "Baixa", className: "text-muted-foreground" },
  { key: "medium", label: "Média", className: "text-primary" },
  { key: "high", label: "Alta", className: "text-orange-500" },
  { key: "urgent", label: "Urgente", className: "text-destructive" },
] as const;

export type PriorityKey = (typeof PRIORITIES)[number]["key"];

export function priorityLabel(key: string | null | undefined) {
  return PRIORITIES.find((p) => p.key === key)?.label ?? "Média";
}

export function priorityClass(key: string | null | undefined) {
  return PRIORITIES.find((p) => p.key === key)?.className ?? "text-primary";
}

export const CLIENT_STATUS = [
  { key: "active", label: "Ativo" },
  { key: "onboarding", label: "Em implantação" },
  { key: "paused", label: "Pausado" },
  { key: "churned", label: "Encerrado" },
] as const;

export function clientStatusLabel(key: string | null | undefined) {
  return CLIENT_STATUS.find((s) => s.key === key)?.label ?? (key ?? "—");
}

export const PIPELINE_ICONS = [
  "Layers",
  "Palette",
  "PenLine",
  "BarChart3",
  "Video",
  "FileText",
  "Target",
  "Camera",
  "Megaphone",
] as const;

/** Paleta discreta usada para identificar cada lista do espaço do cliente. */
export const LIST_COLORS = [
  "#6366f1",
  "#0ea5e9",
  "#14b8a6",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
  "#64748b",
] as const;
