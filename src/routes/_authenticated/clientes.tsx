import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CalendarDays, LayoutGrid, List, Plus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { AccessGuard } from "@/components/access-guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, relativeTime } from "@/components/ui-bits";
import { createClientAccount, listClientsBoard } from "@/lib/clients.functions";
import { CLIENT_STATUS, clientStatusLabel } from "@/lib/client-workspace";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes — Lead Flow" },
      { name: "description", content: "Carteira operacional: acompanhe tarefas, criativos, copies e entregas de cada cliente." },
      { property: "og:title", content: "Clientes — Lead Flow" },
      { property: "og:description", content: "Carteira operacional com o ambiente de produção de cada cliente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AccessGuard module="clients">
      <ClientsPage />
    </AccessGuard>
  ),
});

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("pt-BR");
}

function ClientsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const fetchBoard = useServerFn(listClientsBoard);
  const create = useServerFn(createClientAccount);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [manager, setManager] = useState("all");
  const [sort, setSort] = useState("name");
  const [view, setView] = useState<"cards" | "list">("cards");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", company: "", ownerId: "", status: "active", template: true });

  const { data, isLoading } = useQuery({ queryKey: ["clients-board"], queryFn: () => fetchBoard() });

  const createMutation = useMutation({
    mutationFn: () =>
      create({
        data: {
          name: form.name.trim(),
          company: form.company.trim() || undefined,
          status: form.status,
          ownerId: form.ownerId || null,
          applyTemplate: form.template,
        },
      }),
    onSuccess: (result) => {
      setOpen(false);
      setForm({ name: "", company: "", ownerId: "", status: "active", template: true });
      queryClient.invalidateQueries({ queryKey: ["clients-board"] });
      toast.success("Cliente criado");
      navigate({ to: "/clientes/$clientId", params: { clientId: result.id } });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = (data?.clients ?? []).filter((c) => {
      if (c.archivedAt) return false;
      if (status !== "all" && c.status !== status) return false;
      if (manager !== "all" && c.ownerId !== manager) return false;
      return term.length === 0 || [c.name, c.company, c.ownerName].some((v) => String(v ?? "").toLowerCase().includes(term));
    });
    return [...list].sort((a, b) => {
      if (sort === "tasks") return b.tasks - a.tasks;
      if (sort === "overdue") return b.overdue - a.overdue;
      if (sort === "recent") return String(b.lastActivity ?? "").localeCompare(String(a.lastActivity ?? ""));
      return a.name.localeCompare(b.name);
    });
  }, [data, search, status, manager, sort]);

  return (
    <div className="space-y-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clientes</h1>
          <p className="text-sm text-muted-foreground">Gerencie seus clientes e acesse os workspaces operacionais</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-1.5 h-4 w-4" /> Novo cliente
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo cliente</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Nome</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Pousada Recanto Verde" />
              </div>
              <div className="space-y-1.5">
                <Label>Empresa</Label>
                <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Gestor</Label>
                  <Select value={form.ownerId} onValueChange={(v) => setForm({ ...form, ownerId: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {(data?.managers ?? []).map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CLIENT_STATUS.map((s) => (
                        <SelectItem key={s.key} value={s.key}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">Aplicar template operacional padrão</p>
                  <p className="text-xs text-muted-foreground">Cria Edição de Criativos, Copy, Gestão de Criativos e Vídeos</p>
                </div>
                <Switch checked={form.template} onCheckedChange={(v) => setForm({ ...form, template: v })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button disabled={!form.name.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
                Criar cliente
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar clientes..." />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {CLIENT_STATUS.map((s) => (
              <SelectItem key={s.key} value={s.key}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={manager} onValueChange={setManager}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Gestor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os gestores</SelectItem>
            {(data?.managers ?? []).map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name">Nome</SelectItem>
            <SelectItem value="tasks">Mais tarefas</SelectItem>
            <SelectItem value="overdue">Mais atrasadas</SelectItem>
            <SelectItem value="recent">Atividade recente</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex overflow-hidden rounded-lg border">
          <button
            onClick={() => setView("cards")}
            className={cn("px-2.5 py-2", view === "cards" ? "bg-muted text-foreground" : "text-muted-foreground")}
            aria-label="Ver em cards"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView("list")}
            className={cn("px-2.5 py-2", view === "list" ? "bg-muted text-foreground" : "text-muted-foreground")}
            aria-label="Ver em lista"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : rows.length === 0 ? (
        <EmptyState title="Nenhum cliente" description="Crie o primeiro cliente para montar o ambiente operacional." />
      ) : view === "cards" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((c) => (
            <Link
              key={c.id}
              to="/clientes/$clientId"
              params={{ clientId: c.id }}
              className="group rounded-2xl border bg-card p-5 transition hover:shadow-md"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary">
                  {initials(c.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.name}</p>
                  <Badge variant="secondary" className="mt-1">
                    {clientStatusLabel(c.status)}
                  </Badge>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Gestor: {c.ownerName ?? "—"} · Início: {formatDate(c.startedAt)}
              </p>
              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: "Tarefas", value: c.tasks },
                  { label: "Criativos", value: c.creatives },
                  { label: "Copies", value: c.copies },
                  { label: "Pendências", value: c.pending },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg bg-muted/50 py-2">
                    <p className="text-base font-semibold tabular-nums">{item.value}</p>
                    <p className="text-[11px] text-muted-foreground">{item.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" /> {formatDate(c.nextDue)}
                </span>
                <span>{c.lastActivity ? relativeTime(c.lastActivity) : "sem atividade"}</span>
              </div>
              {c.overdue > 0 && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" /> {c.overdue} atrasada(s)
                </p>
              )}
            </Link>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Gestor</th>
                <th className="px-4 py-3">Tarefas</th>
                <th className="px-4 py-3">Atrasadas</th>
                <th className="px-4 py-3">Próxima entrega</th>
                <th className="px-4 py-3">Última atividade</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="px-4 py-3 font-medium">
                    <Link to="/clientes/$clientId" params={{ clientId: c.id }} className="hover:underline">
                      {c.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{clientStatusLabel(c.status)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.ownerName ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums">{c.tasks}</td>
                  <td className="px-4 py-3 tabular-nums">{c.overdue}</td>
                  <td className="px-4 py-3">{formatDate(c.nextDue)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.lastActivity ? relativeTime(c.lastActivity) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Users className="h-3.5 w-3.5" /> {rows.length} cliente(s) na carteira
      </p>
    </div>
  );
}
