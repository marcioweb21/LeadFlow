import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/ui-bits";
import { DateBadge, ErrorBlock, Initials, ProgressBar, ProjectStatusBadge, TableSkeleton, formatDay } from "@/components/ops-bits";
import { ProjectDialog } from "@/components/project-dialog";
import { TaskDrawer, TaskRow } from "@/components/task-drawer";
import { getProject, archiveProject } from "@/lib/operations.functions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/projetos/$projectId")({
  head: () => ({
    meta: [
      { title: "Projeto — LeadFlow" },
      { name: "description", content: "Detalhes do projeto: tarefas, equipe, prazos e histórico de execução." },
      { property: "og:title", content: "Projeto — LeadFlow" },
      { property: "og:description", content: "Tarefas, equipe, prazos e histórico de execução do projeto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectPage,
});

const TABS = [
  { key: "tasks", label: "Tarefas" },
  { key: "team", label: "Equipe" },
  { key: "history", label: "Histórico" },
];

function ProjectPage() {
  const { projectId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("tasks");
  const [editing, setEditing] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskEditing, setTaskEditing] = useState<any>(null);

  const fetchProject = useServerFn(getProject);
  const archive = useServerFn(archiveProject);
  const query = useQuery({ queryKey: ["project", projectId], queryFn: () => fetchProject({ data: { id: projectId } }) });

  const archiveMutation = useMutation({
    mutationFn: () => archive({ data: { id: projectId } }),
    onSuccess: () => {
      toast.success("Projeto arquivado");
      queryClient.invalidateQueries();
      navigate({ to: "/projetos" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (query.isLoading) {
    return (
      <AppShell title="Projeto" subtitle="Carregando…">
        <TableSkeleton />
      </AppShell>
    );
  }
  if (query.isError || !query.data) {
    return (
      <AppShell title="Projeto" subtitle="Não encontrado">
        <ErrorBlock message="Não foi possível carregar este projeto." onRetry={() => query.refetch()} />
      </AppShell>
    );
  }

  const { project, client, tasks, team, activities, members } = query.data as any;
  const open = tasks.filter((t: any) => t.status !== "done");
  const done = tasks.filter((t: any) => t.status === "done");
  const teamProfiles = members.filter((m: any) => team.includes(m.id));

  return (
    <AppShell
      title={project.name}
      subtitle={client ? `Cliente: ${client.company || client.name}` : "Projeto interno"}
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="mr-1.5 h-4 w-4" /> Editar
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setTaskEditing(null);
              setTaskOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Nova tarefa
          </Button>
        </div>
      }
    >
      <Link to="/projetos" className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Voltar para projetos
      </Link>

      <div className="card-soft grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</p>
          <div className="mt-1">
            <ProjectStatusBadge status={project.status} />
          </div>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Progresso</p>
          <div className="mt-2 flex items-center gap-2">
            <ProgressBar value={project.progress} />
            <span className="text-xs tabular-nums text-muted-foreground">{project.progress}%</span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {project.total > 0 ? `${project.done} de ${project.total} tarefas` : "sem tarefas"}
          </p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Prazo</p>
          <div className="mt-1">
            <DateBadge value={project.due_on} done={project.status === "done"} />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Início: {formatDay(project.starts_on) || "—"}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Responsável</p>
          <p className="mt-1 text-sm">{members.find((m: any) => m.id === project.owner_id)?.full_name ?? "—"}</p>
        </div>
      </div>

      {project.description && <p className="mt-4 whitespace-pre-line text-sm text-muted-foreground">{project.description}</p>}

      <div className="mt-5 flex rounded-lg border border-border bg-card p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              tab === t.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab === "tasks" && (
          <div className="space-y-4">
            <div className="card-soft divide-y divide-border">
              {open.length === 0 ? (
                <EmptyState title="Sem tarefas abertas" description="Crie a primeira entrega deste projeto." />
              ) : (
                open.map((task: any) => (
                  <TaskRow
                    key={task.id}
                    task={{ ...task, assignee: members.find((m: any) => m.id === task.assigned_to) ?? null, project: project, client }}
                    onEdit={() => {
                      setTaskEditing(task);
                      setTaskOpen(true);
                    }}
                  />
                ))
              )}
            </div>
            {done.length > 0 && (
              <div className="card-soft divide-y divide-border opacity-70">
                {done.map((task: any) => (
                  <TaskRow
                    key={task.id}
                    task={{ ...task, assignee: members.find((m: any) => m.id === task.assigned_to) ?? null, project: project, client }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "team" && (
          <div className="card-soft divide-y divide-border">
            {teamProfiles.length === 0 ? (
              <EmptyState title="Sem equipe definida" description="Edite o projeto para adicionar pessoas." />
            ) : (
              teamProfiles.map((m: any) => (
                <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                  <Initials name={m.full_name ?? m.email} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.full_name ?? m.email}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="card-soft divide-y divide-border">
            {activities.length === 0 ? (
              <EmptyState title="Sem histórico" description="As movimentações do projeto aparecerão aqui." />
            ) : (
              activities.map((a: any) => (
                <div key={a.id} className="px-4 py-3">
                  <p className="text-sm">{a.title}</p>
                  <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString("pt-BR")}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <div className="mt-6">
        <Button size="sm" variant="ghost" onClick={() => archiveMutation.mutate()}>
          Arquivar projeto
        </Button>
      </div>

      <ProjectDialog open={editing} onOpenChange={setEditing} project={project} />
      <TaskDrawer
        open={taskOpen}
        onOpenChange={setTaskOpen}
        task={taskEditing}
        defaults={{ projectId, ...(project.client_id ? { clientId: project.client_id } : {}) }}
      />
    </AppShell>
  );
}
