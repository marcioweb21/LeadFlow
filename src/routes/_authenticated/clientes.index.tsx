import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Search, AlertTriangle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, formatCurrency } from "@/components/ui-bits";
import {
  ClientStatusBadge,
  DateBadge,
  ErrorBlock,
  FilterTabs,
  Initials,
  KpiTile,
  TableSkeleton,
  useDebounced,
} from "@/components/ops-bits";
import { listClients, saveClient } from "@/lib/operations.functions";
import { listTeam } from "@/lib/settings.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/clientes/")({
  head: () => ({
    meta: [
      { title: "Clientes — LeadFlow" },
      { name: "description", content: "Gerencie sua carteira, serviços ativos e a operação de cada cliente da agência." },
      { property: "og:title", content: "Clientes — LeadFlow" },
      { property: "og:description", content: "Carteira de clientes, serviços contratados e operação em andamento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClientsPage,
});

const FILTERS = [
  { key: "all", label: "Todos" },
  { key: "active", label: "Ativos" },
  { key: "onboarding", label: "Onboarding" },
  { key: "attention", label: "Em atenção" },
  { key: "inactive", label: "Inativos" },
  { key: "ended", label: "Encerrados" },
];

function ClientsPage() {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const debounced = useDebounced(search);
  const fetchClients = useServerFn(listClients);

  const query = useQuery({
    queryKey: ["clients", status, debounced],
    queryFn: () => fetchClients({ data: { status, search: debounced || undefined } }),
  });

  const summary = query.data?.summary;
  const clients = query.data?.clients ?? [];

  return (
    <AppShell
      title="Clientes"
      subtitle="Gerencie sua carteira, serviços ativos e operação de cada cliente."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Novo cliente
        </Button>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="Clientes ativos" value={summary?.active ?? "—"} />
        <KpiTile label="Novos este mês" value={summary?.newThisMonth ?? "—"} />
        <KpiTile label="Em atenção" value={summary?.attention ?? "—"} />
        {summary && summary.recurringValue > 0 ? (
          <KpiTile label="Receita recorrente" value={formatCurrency(summary.recurringValue)} hint="Serviços recorrentes ativos" />
        ) : (
          <KpiTile label="Projetos ativos" value={summary?.activeProjects ?? "—"} />
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <FilterTabs options={FILTERS} value={status} onChange={setStatus} />
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, empresa ou responsável…"
            className="pl-9"
          />
        </div>
      </div>

      <div className="mt-4">
        {query.isLoading ? (
          <TableSkeleton />
        ) : query.isError ? (
          <ErrorBlock message="Não foi possível carregar os clientes." onRetry={() => query.refetch()} />
        ) : clients.length === 0 ? (
          <EmptyState
            title="Nenhum cliente ainda"
            description="Quando você fechar uma venda, poderá transformar a oportunidade em cliente."
          />
        ) : (
          <div className="card-soft overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2 font-medium">Cliente</th>
                  <th className="px-4 py-2 font-medium">Serviço</th>
                  <th className="px-4 py-2 font-medium">Responsável</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Próxima entrega</th>
                  <th className="px-4 py-2 text-right font-medium">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {clients.map((c: any) => (
                  <tr key={c.id} className="h-[52px] hover:bg-muted/40">
                    <td className="px-4">
                      <Link to="/clientes/$clientId" params={{ clientId: c.id }} className="flex items-center gap-2">
                        <Initials name={c.company || c.name} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{c.company || c.name}</span>
                          {c.company && <span className="block truncate text-xs text-muted-foreground">{c.name}</span>}
                        </span>
                        {(c.overdueTasks > 0 || c.lateProject) && (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        )}
                      </Link>
                    </td>
                    <td className="px-4 text-xs text-muted-foreground">
                      {c.services.length ? c.services.map((s: any) => s.name).join(" · ") : "—"}
                    </td>
                    <td className="px-4 text-xs text-muted-foreground">{c.owner?.full_name ?? "—"}</td>
                    <td className="px-4">
                      <ClientStatusBadge status={c.status} />
                    </td>
                    <td className="px-4">
                      {c.nextDelivery ? (
                        <span className="flex flex-col">
                          <span className="truncate text-xs">{c.nextDelivery.title}</span>
                          <DateBadge value={c.nextDelivery.due_at} />
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 text-right text-xs tabular-nums">
                      {c.recurringValue > 0 ? formatCurrency(c.recurringValue) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <NewClientDialog open={creating} onOpenChange={setCreating} />
    </AppShell>
  );
}

function NewClientDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", ownerId: "" });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useServerFn(saveClient);
  const fetchTeam = useServerFn(listTeam);
  const team = useQuery({ queryKey: ["team"], queryFn: () => fetchTeam(), enabled: open });

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          name: form.name,
          company: form.company || null,
          email: form.email || null,
          phone: form.phone || null,
          ownerId: form.ownerId || null,
        },
      }),
    onSuccess: (res: any) => {
      toast.success("Cliente criado");
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      onOpenChange(false);
      navigate({ to: "/clientes/$clientId", params: { clientId: res.id } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo cliente</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>Nome do contato</Label>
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
            <Label>Responsável pela conta</Label>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.ownerId}
              onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
            >
              <option value="">Sem responsável</option>
              {(team.data?.members ?? []).map((m: any) => (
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
          <Button disabled={form.name.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate()}>
            Criar cliente
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
