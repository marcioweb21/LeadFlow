import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LayoutGrid, List, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/ui-bits";
import {
  DateBadge,
  ErrorBlock,
  FilterTabs,
  Initials,
  KpiTile,
  ProgressBar,
  ProjectStatusBadge,
  PROJECT_STATUS,
  TableSkeleton,
  useDebounced,
} from "@/components/ops-bits";
import { ProjectDialog } from "@/components/project-dialog";
import { listProjects } from "@/lib/operations.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Search = { cliente?: string | undefined };

export const Route = createFileRoute("/_authenticated/projetos/")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    cliente: typeof search["cliente"] === "string" ? (search["cliente"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Projetos — LeadFlow" },
      { name: "description", content: "Acompanhe execução, responsáveis, prazos e entregas da agência." },
      { property: "og:title", content: "Projetos — LeadFlow" },
      { property: "og:description", content: "Execução, responsáveis, prazos e entregas em um só painel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectsPage,
});

const FILTERS = [
  { key: "all", label: "Todos" },
  { key: "running", label: "Ativos" },
  { key: "late", label: "Atrasados" },
  { key: "review", label: "Em revisão" },
  { key: "done", label: "Concluídos" },
];

const KANBAN_COLUMNS = ["planning", "running", "review", "waiting_client", "done"];

function ProjectsPage() {
  const { cliente } = Route.useSearch();
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"list" | "kanban">("list");
  const [creating, setCreating] = useState(false);
  const debounced = useDebounced(search);
  const fetchProjects = useServerFn(listProjects);

  const query = useQuery({
    queryKey: ["projects", status, debounced, cliente ?? null],
    queryFn: () => fetchProjects({ data: { status, search: debounced || undefined, clientId: cliente } }),
  });

  const projects = query.data?.projects ?? [];
  const summary = query.data?.summary;

  return (
    <AppShell
      title="Projetos"
      subtitle="Acompanhe execução, responsáveis, prazos e entregas da agência."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Novo projeto
        </Button>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="Ativos" value={summary?.active ?? "—"} />
        <KpiTile label="Atrasados" value={summary?.late ?? "—"} />
        <KpiTile label="Em revisão" value={summary?.review ?? "—"} />
        <KpiTile label="Concluídos no mês" value={summary?.doneThisMonth ?? "—"} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <FilterTabs options={FILTERS} value={status} onChange={setStatus} />
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar projeto…" className="pl-9" />
        </div>
        <div className="flex rounded-lg border border-border bg-card p-1">
          <button
            onClick={() => setView("list")}
            className={cn("rounded-md p-1.5", view === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
          >
            <List className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView("kanban")}
            className={cn("rounded-md p-1.5", view === "kanban" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4">
        {query.isLoading ? (
          <TableSkeleton />
        ) : query.isError ? (
          <ErrorBlock message="Não foi possível carregar os projetos." onRetry={() => query.refetch()} />
        ) : projects.length === 0 ? (
          <EmptyState title="Nenhum projeto ativo" description="Crie um projeto para começar a execução." />
        ) : view === "list" ? (
          <div className="card-soft overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2 font-medium">Projeto</th>
                  <th className="px-4 py-2 font-medium">Cliente</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Progresso</th>
                  <th className="px-4 py-2 font-medium">Responsável</th>
                  <th className="px-4 py-2 font-medium">Prazo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {projects.map((p: any) => (
                  <tr key={p.id} className="h-[52px] hover:bg-muted/40">
                    <td className="px-4">
                      <Link to="/projetos/$projectId" params={{ projectId: p.id }} className="font-medium hover:underline">
                        {p.name}
                      </Link>
                    </td>
                    <td className="px-4 text-xs text-muted-foreground">{p.client?.company || p.client?.name || "—"}</td>
                    <td className="px-4">
                      <ProjectStatusBadge status={p.status} />
                    </td>
                    <td className="px-4">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={p.progress} className="w-24" />
                        <span className="text-xs tabular-nums text-muted-foreground">{p.progress}%</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {p.total > 0 ? `${p.done} de ${p.total} tarefas` : "sem tarefas"}
                      </span>
                    </td>
                    <td className="px-4 text-xs text-muted-foreground">{p.owner?.full_name ?? "—"}</td>
                    <td className="px-4">
                      <DateBadge value={p.due_on} done={p.status === "done"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {KANBAN_COLUMNS.map((col) => (
              <div key={col} className="w-64 shrink-0">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {PROJECT_STATUS[col]?.label} · {projects.filter((p: any) => p.status === col).length}
                </p>
                <div className="space-y-2">
                  {projects
                    .filter((p: any) => p.status === col)
                    .map((p: any) => (
                      <Link
                        key={p.id}
                        to="/projetos/$projectId"
                        params={{ projectId: p.id }}
                        className="block rounded-lg border border-border bg-card p-3 hover:bg-muted/40"
                      >
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{p.client?.company || p.client?.name || "Sem cliente"}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <ProgressBar value={p.progress} />
                          <span className="text-[11px] tabular-nums text-muted-foreground">{p.progress}%</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <DateBadge value={p.due_on} done={p.status === "done"} />
                          {p.owner && <Initials name={p.owner.full_name ?? p.owner.email} className="h-6 w-6" />}
                        </div>
                      </Link>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ProjectDialog open={creating} onOpenChange={setCreating} defaults={cliente ? { clientId: cliente } : undefined} />
    </AppShell>
  );
}
