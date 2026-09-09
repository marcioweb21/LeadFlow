import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  listVeazzyClients,
  listWorkspacesForVeazzy,
  createVeazzyClient,
  updateVeazzyClient,
  removeVeazzyClient,
} from "@/lib/veazzy.functions";
import { SEGMENTS, VEAZZY_STATUS, segmentLabel, veazzyStatusLabel } from "@/lib/workspace-type";

export const Route = createFileRoute("/_authenticated/admin/veazzy-clients")({
  head: () => ({
    meta: [
      { title: "Clientes Veazzy — Administração Lead Flow" },
      { name: "description", content: "Gestão dos acessos oficiais concedidos aos clientes da Veazzy." },
      { property: "og:title", content: "Clientes Veazzy — Administração Lead Flow" },
      { property: "og:description", content: "Painel administrativo dos acessos oficiais Veazzy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VeazzyClientsPage,
});

const EMPTY = {
  companyName: "",
  contactName: "",
  email: "",
  phone: "",
  segment: "servicos",
  organizationId: "",
  expiresAt: "",
  notes: "",
};

function fmt(value: string | null) {
  return value ? new Date(value).toLocaleDateString("pt-BR") : "Sem prazo";
}

function VeazzyClientsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const fetchClients = useServerFn(listVeazzyClients);
  const fetchWorkspaces = useServerFn(listWorkspacesForVeazzy);
  const create = useServerFn(createVeazzyClient);
  const update = useServerFn(updateVeazzyClient);
  const remove = useServerFn(removeVeazzyClient);

  const { data, isLoading } = useQuery({ queryKey: ["veazzy-clients"], queryFn: () => fetchClients() });
  const { data: workspaces } = useQuery({ queryKey: ["veazzy-workspaces"], queryFn: () => fetchWorkspaces() });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.rows ?? []).filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!term) return true;
      return [r.companyName, r.contactName, r.email, r.workspaceName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [data, statusFilter, search]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["veazzy-clients"] });

  const createMutation = useMutation({
    mutationFn: () =>
      create({
        data: {
          companyName: form.companyName,
          contactName: form.contactName,
          email: form.email,
          phone: form.phone,
          segment: form.segment,
          ...(form.organizationId ? { organizationId: form.organizationId } : {}),
          accessType: "official",
          status: "active" as const,
          expiresAt: form.expiresAt,
          notes: form.notes,
        },
      }),
    onSuccess: async () => {
      setOpen(false);
      setForm({ ...EMPTY });
      await invalidate();
      toast.success("Cliente Veazzy cadastrado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: "active" | "suspended" | "expired" | "cancelled" }) =>
      update({ data: input }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Situação atualizada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Registro removido");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stats = data?.stats;

  return (
    <AdminShell
      title="Clientes Veazzy"
      subtitle="Acessos oficiais concedidos pela Veazzy — não são contas de teste"
      actions={
        <Button onClick={() => setOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Novo cliente
        </Button>
      }
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        {[
          { label: "Total", value: stats?.total ?? 0 },
          { label: "Ativos", value: stats?.active ?? 0 },
          { label: "Suspensos", value: stats?.suspended ?? 0 },
          { label: "Expirados", value: stats?.expired ?? 0 },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border bg-card p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por empresa, responsável, e-mail ou workspace"
          className="sm:max-w-sm"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as situações</SelectItem>
            {VEAZZY_STATUS.map((s) => (
              <SelectItem key={s.key} value={s.key}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nenhum cliente Veazzy cadastrado com esses filtros.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Empresa</th>
                <th className="px-4 py-3">Responsável</th>
                <th className="px-4 py-3">Segmento</th>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Início</th>
                <th className="px-4 py-3">Validade</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{r.companyName}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.contactName ?? "—"}
                    {r.email ? <span className="block text-xs">{r.email}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{segmentLabel(r.segment)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.workspaceName ?? "Não vinculado"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{fmt(r.startedAt)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{fmt(r.expiresAt)}</td>
                  <td className="px-4 py-3">
                    <Select
                      value={r.status}
                      onValueChange={(v) =>
                        statusMutation.mutate({
                          id: r.id,
                          status: v as "active" | "suspended" | "expired" | "cancelled",
                        })
                      }
                    >
                      <SelectTrigger className="h-8 w-36">
                        <SelectValue>{veazzyStatusLabel(r.status)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {VEAZZY_STATUS.map((s) => (
                          <SelectItem key={s.key} value={s.key}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => removeMutation.mutate(r.id)}
                      aria-label={`Remover ${r.companyName}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo cliente Veazzy</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label>Empresa</Label>
              <Input
                value={form.companyName}
                onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Responsável</Label>
              <Input
                value={form.contactName}
                onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Telefone</Label>
              <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Segmento</Label>
              <Select value={form.segment} onValueChange={(v) => setForm((f) => ({ ...f, segment: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEGMENTS.map((s) => (
                    <SelectItem key={s.key} value={s.key}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Vincular a um workspace (opcional)</Label>
              <Select
                value={form.organizationId || "none"}
                onValueChange={(v) => setForm((f) => ({ ...f, organizationId: v === "none" ? "" : v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Não vincular agora</SelectItem>
                  {(workspaces ?? []).map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Ao vincular, o workspace passa para a experiência Business e é marcado como Cliente Veazzy.
              </p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Validade do acesso (opcional)</Label>
              <Input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Observações internas</Label>
              <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={form.companyName.trim().length < 2 || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? "Salvando…" : "Cadastrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
