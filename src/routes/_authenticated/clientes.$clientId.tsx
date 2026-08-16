import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronRight, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, formatCurrency, formatDateTime, relativeTime } from "@/components/ui-bits";
import {
  ClientStatusBadge,
  CLIENT_STATUS,
  DateBadge,
  ErrorBlock,
  Initials,
  ProgressBar,
  ProjectStatusBadge,
  TableSkeleton,
} from "@/components/ops-bits";
import { getClient, saveClient, setClientStatus, archiveClient, saveClientService, deleteClientService } from "@/lib/operations.functions";
import { TaskDrawer, TaskRow } from "@/components/task-drawer";
import { ProjectDialog } from "@/components/project-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/clientes/$clientId")({
  head: () => ({
    meta: [
      { title: "Ficha do cliente — LeadFlow" },
      { name: "description", content: "Serviços contratados, projetos, tarefas e histórico do cliente em um só lugar." },
      { property: "og:title", content: "Ficha do cliente — LeadFlow" },
      { property: "og:description", content: "Operação completa do cliente: serviços, projetos, tarefas e histórico." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClientPage,
});

function ClientPage() {
  const { clientId } = Route.useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const fetchClient = useServerFn(getClient);
  const changeStatus = useServerFn(setClientStatus);
  const archive = useServerFn(archiveClient);

  const [taskOpen, setTaskOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const query = useQuery({ queryKey: ["client", clientId], queryFn: () => fetchClient({ data: { id: clientId } }) });

  const statusMutation = useMutation({
    mutationFn: (status: string) => changeStatus({ data: { id: clientId, status: status as never } }),
    onSuccess: () => {
      toast.success("Status atualizado");
      queryClient.invalidateQueries({ queryKey: ["client", clientId] });
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archive({ data: { id: clientId } }),
    onSuccess: () => {
      toast.success("Cliente arquivado");
      navigate({ to: "/clientes" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (query.isLoading) {
    return (
      <AppShell title="Cliente">
        <TableSkeleton />
      </AppShell>
    );
  }
  if (query.isError || !query.data) {
    return (
      <AppShell title="Cliente">
        <ErrorBlock message="Não foi possível carregar o cliente." onRetry={() => query.refetch()} />
      </AppShell>
    );
  }

  const { client, services, projects, tasks, activities, members } = query.data as any;
  const owner = members.find((m: any) => m.id === client.owner_id);
  const pending = tasks.filter((t: any) => t.status === "pending");
  const nextTask = pending[0] ?? null;
  const recurring = services
    .filter((s: any) => s.billing_type === "recurring")
    .reduce((acc: number, s: any) => acc + Number(s.value ?? 0), 0);

  return (
    <AppShell
      title={client.company || client.name}
      subtitle={`Cliente desde ${formatDateTime(client.started_at)}${owner ? ` · Responsável: ${owner.full_name ?? owner.email}` : ""}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setTaskOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Nova tarefa
          </Button>
          <Button size="sm" onClick={() => setProjectOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Novo projeto
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditOpen(true)}>Editar cliente</DropdownMenuItem>
              {Object.entries(CLIENT_STATUS)
                .filter(([key]) => key !== client.status)
                .map(([key, meta]) => (
                  <DropdownMenuItem key={key} onClick={() => statusMutation.mutate(key)}>
                    Marcar como {meta.label.toLowerCase()}
                  </DropdownMenuItem>
                ))}
              <DropdownMenuItem onClick={() => setArchiveOpen(true)}>Arquivar</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      }
    >
      <nav className="mb-3 flex items-center gap-1 text-xs text-muted-foreground">
        <Link to="/clientes" className="hover:text-foreground">
          Clientes
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground">{client.company || client.name}</span>
        <span className="ml-2">
          <ClientStatusBadge status={client.status} />
        </span>
      </nav>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Visão geral</TabsTrigger>
          <TabsTrigger value="projects">Projetos</TabsTrigger>
          <TabsTrigger value="tasks">Tarefas</TabsTrigger>
          <TabsTrigger value="history">Histórico</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <section className="card-soft p-4">
              <h2 className="text-sm font-semibold">Informações principais</h2>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                <Info label="Contato" value={client.name} />
                <Info label="Responsável" value={owner?.full_name ?? owner?.email ?? "—"} />
                <Info label="E-mail" value={client.email ?? "—"} />
                <Info label="Telefone" value={client.phone ?? "—"} />
                <Info label="Cliente desde" value={formatDateTime(client.started_at)} />
                {recurring > 0 && <Info label="Recorrência" value={`${formatCurrency(recurring)}/mês`} />}
              </dl>
            </section>

            <section className="card-soft p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Serviços contratados</h2>
                <ServiceDialog clientId={clientId} />
              </div>
              <div className="mt-3 space-y-2">
                {services.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum serviço cadastrado.</p>
                ) : (
                  services.map((s: any) => <ServiceRow key={s.id} service={s} clientId={clientId} />)
                )}
              </div>
            </section>

            <section className="card-soft p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Projetos ativos</h2>
                <Link to="/projetos" search={{ cliente: clientId }} className="text-xs text-primary hover:underline">
                  Ver todos
                </Link>
              </div>
              <div className="mt-3 space-y-2">
                {projects.filter((p: any) => p.status !== "done").length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum projeto ativo.</p>
                ) : (
                  projects
                    .filter((p: any) => p.status !== "done")
                    .slice(0, 4)
                    .map((p: any) => <ProjectMini key={p.id} project={p} />)
                )}
              </div>
            </section>
          </div>

          <div className="space-y-4">
            <section className="card-soft p-4">
              <h2 className="text-sm font-semibold">Próxima ação</h2>
              {nextTask ? (
                <div className="mt-2">
                  <p className="text-sm font-medium">{nextTask.title}</p>
                  <DateBadge value={nextTask.due_at} />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {members.find((m: any) => m.id === nextTask.assigned_to)?.full_name ?? "Sem responsável"}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Nenhuma ação pendente.</p>
              )}
            </section>

            <section className="card-soft p-4">
              <h2 className="text-sm font-semibold">Próximas tarefas</h2>
              <div className="mt-2 space-y-1">
                {pending.slice(0, 5).map((t: any) => (
                  <TaskRow key={t.id} task={{ ...t, assignee: members.find((m: any) => m.id === t.assigned_to) ?? null }} compact />
                ))}
                {pending.length === 0 && <p className="text-sm text-muted-foreground">Tudo em dia.</p>}
              </div>
            </section>

            <section className="card-soft p-4">
              <h2 className="text-sm font-semibold">Atividade recente</h2>
              <ol className="mt-3 space-y-3">
                {activities.slice(0, 8).map((a: any) => (
                  <li key={a.id} className="border-l-2 border-border pl-3">
                    <p className="text-sm">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{relativeTime(a.created_at)}</p>
                  </li>
                ))}
                {activities.length === 0 && <p className="text-sm text-muted-foreground">Sem histórico ainda.</p>}
              </ol>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="projects" className="mt-4 space-y-2">
          {projects.length === 0 ? (
            <EmptyState title="Nenhum projeto ainda" description="Crie o primeiro projeto para este cliente." />
          ) : (
            projects.map((p: any) => <ProjectMini key={p.id} project={p} />)
          )}
        </TabsContent>

        <TabsContent value="tasks" className="mt-4">
          {tasks.length === 0 ? (
            <EmptyState title="Nenhuma tarefa" description="Tudo em dia por aqui." />
          ) : (
            <div className="card-soft divide-y divide-border">
              {tasks.map((t: any) => (
                <TaskRow key={t.id} task={{ ...t, assignee: members.find((m: any) => m.id === t.assigned_to) ?? null }} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          {activities.length === 0 ? (
            <EmptyState title="Sem histórico" />
          ) : (
            <ol className="card-soft divide-y divide-border">
              {activities.map((a: any) => (
                <li key={a.id} className="px-4 py-3">
                  <p className="text-sm">{a.title}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</p>
                </li>
              ))}
            </ol>
          )}
        </TabsContent>
      </Tabs>

      <TaskDrawer open={taskOpen} onOpenChange={setTaskOpen} defaults={{ clientId }} />
      <ProjectDialog open={projectOpen} onOpenChange={setProjectOpen} defaults={{ clientId }} />
      <EditClientDialog open={editOpen} onOpenChange={setEditOpen} client={client} members={members} />

      <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              O histórico, projetos e tarefas continuam preservados. O cliente sai da carteira ativa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => archiveMutation.mutate()}>Arquivar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

function ProjectMini({ project }: { project: any }) {
  return (
    <Link
      to="/projetos/$projectId"
      params={{ projectId: project.id }}
      className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-muted/40"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{project.name}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <ProgressBar value={project.progress} className="max-w-[160px]" />
          <span className="text-xs tabular-nums text-muted-foreground">{project.progress}%</span>
        </div>
      </div>
      <ProjectStatusBadge status={project.status} />
      <DateBadge value={project.due_on} done={project.status === "done"} />
    </Link>
  );
}

function ServiceRow({ service, clientId }: { service: any; clientId: string }) {
  const queryClient = useQueryClient();
  const remove = useServerFn(deleteClientService);
  const mutation = useMutation({
    mutationFn: () => remove({ data: { id: service.id } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["client", clientId] }),
  });
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
      <Initials name={service.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{service.name}</p>
        <p className="text-xs text-muted-foreground">
          {service.billing_type === "recurring" ? "Recorrente" : "Projeto"}
          {service.value ? ` · ${formatCurrency(Number(service.value))}` : ""}
        </p>
      </div>
      <Button size="sm" variant="ghost" onClick={() => mutation.mutate()}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

function ServiceDialog({ clientId }: { clientId: string }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", billingType: "recurring", value: "" });
  const queryClient = useQueryClient();
  const save = useServerFn(saveClientService);
  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          clientId,
          name: form.name,
          billingType: form.billingType as "recurring" | "project",
          value: form.value ? Number(form.value) : null,
        },
      }),
    onSuccess: () => {
      toast.success("Serviço adicionado");
      setForm({ name: "", billingType: "recurring", value: "" });
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["client", clientId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Plus className="mr-1.5 h-4 w-4" /> Serviço
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo serviço contratado</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>Serviço</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Tráfego pago, Social media, Website…"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Tipo</Label>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={form.billingType}
                  onChange={(e) => setForm({ ...form, billingType: e.target.value })}
                >
                  <option value="recurring">Recorrente</option>
                  <option value="project">Projeto</option>
                </select>
              </div>
              <div className="grid gap-1.5">
                <Label>Valor</Label>
                <Input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button disabled={form.name.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate()}>
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function EditClientDialog({
  open,
  onOpenChange,
  client,
  members,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  client: any;
  members: any[];
}) {
  const [form, setForm] = useState({
    name: client.name ?? "",
    company: client.company ?? "",
    email: client.email ?? "",
    phone: client.phone ?? "",
    ownerId: client.owner_id ?? "",
  });
  const queryClient = useQueryClient();
  const save = useServerFn(saveClient);
  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          id: client.id,
          name: form.name,
          company: form.company || null,
          email: form.email || null,
          phone: form.phone || null,
          ownerId: form.ownerId || null,
        },
      }),
    onSuccess: () => {
      toast.success("Cliente atualizado");
      onOpenChange(false);
      queryClient.invalidateQueries({ queryKey: ["client", client.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar cliente</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>Contato</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label>Empresa</Label>
            <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>E-mail</Label>
              <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Telefone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Responsável</Label>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.ownerId}
              onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
            >
              <option value="">Sem responsável</option>
              {members.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.full_name ?? m.email}
                </option>
              ))}
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
