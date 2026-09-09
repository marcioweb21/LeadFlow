import type { TaskRow } from "@/lib/tasks.functions";

export const PRIORITY_UI: Record<string, { label: string; dot: string; text: string }> = {
  low: { label: "Baixa", dot: "bg-slate-400", text: "text-muted-foreground" },
  medium: { label: "Normal", dot: "bg-sky-500", text: "text-sky-600" },
  high: { label: "Alta", dot: "bg-amber-500", text: "text-amber-600" },
  urgent: { label: "Urgente", dot: "bg-rose-500", text: "text-rose-600" },
};

export const STATUS_UI: Record<string, { label: string; className: string }> = {
  pending: { label: "Pendente", className: "bg-muted text-muted-foreground" },
  in_progress: { label: "Em andamento", className: "bg-sky-500/10 text-sky-600" },
  done: { label: "Concluída", className: "bg-emerald-500/10 text-emerald-600" },
  archived: { label: "Arquivada", className: "bg-muted text-muted-foreground" },
  cancelled: { label: "Cancelada", className: "bg-rose-500/10 text-rose-600" },
};

export function isOverdue(task: TaskRow) {
  return Boolean(task.due_at) && task.status !== "done" && task.status !== "cancelled" && new Date(task.due_at!) < new Date();
}

export function formatDue(value: string | null) {
  if (!value) return "Sem data";
  const date = new Date(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((day.getTime() - today.getTime()) / 86400000);
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (diff === 0) return `Hoje · ${time}`;
  if (diff === 1) return `Amanhã · ${time}`;
  if (diff === -1) return `Ontem · ${time}`;
  return `${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} · ${time}`;
}

export type TaskGroup = { key: string; label: string; tasks: TaskRow[] };

/** Agrupa a lista principal por data: atrasadas → hoje → amanhã → 7 dias → sem data → concluídas. */
export function groupTasks(tasks: TaskRow[]): TaskGroup[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime() + 86400000);
  const in7 = new Date(today.getTime() + 8 * 86400000);

  const buckets: Record<string, TaskRow[]> = { overdue: [], today: [], tomorrow: [], week: [], later: [], none: [], done: [] };

  for (const task of tasks) {
    if (task.status === "done" || task.status === "cancelled") {
      buckets["done"]!.push(task);
      continue;
    }
    if (!task.due_at) {
      buckets["none"]!.push(task);
      continue;
    }
    const due = new Date(task.due_at);
    if (due < new Date() && due < tomorrow) buckets["overdue"]!.push(task);
    else if (due < tomorrow) buckets["today"]!.push(task);
    else if (due < new Date(tomorrow.getTime() + 86400000)) buckets["tomorrow"]!.push(task);
    else if (due < in7) buckets["week"]!.push(task);
    else buckets["later"]!.push(task);
  }

  const labels: Array<[string, string]> = [
    ["overdue", "Atrasadas"],
    ["today", "Hoje"],
    ["tomorrow", "Amanhã"],
    ["week", "Próximos 7 dias"],
    ["later", "Mais adiante"],
    ["none", "Sem data"],
    ["done", "Concluídas"],
  ];

  return labels
    .map(([key, label]) => ({ key, label, tasks: buckets[key] ?? [] }))
    .filter((group) => group.tasks.length > 0);
}
