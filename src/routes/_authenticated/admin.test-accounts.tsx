import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Copy, RefreshCw, Ban } from "lucide-react";
import {
  approveTestRequest,
  generateTestInvite,
  getTestAccountHistory,
  getTestAccountsPanel,
  rejectTestRequest,
  revokeTestInvite,
  setTestAccountStatus,
  updateTestSettings,
  updateTestTrial,
} from "@/lib/test-accounts.functions";
import { AdminShell, AdminCard } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/test-accounts")({
  head: () => ({
    meta: [
      { title: "Contas de Teste — Administração Lead Flow" },
      {
        name: "description",
        content: "Convites controlados, aprovação manual e prazos das contas de teste do Lead Flow.",
      },
      { property: "og:title", content: "Contas de Teste — Administração Lead Flow" },
      { property: "og:description", content: "Crie convites, aprove solicitações e controle prazos de teste." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminTestAccounts,
});

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  active: "Ativo",
  expired: "Expirado",
  suspended: "Suspenso",
  revoked: "Revogado",
  rejected: "Recusado",
};

const FILTERS = ["all", "pending", "active", "expired", "suspended", "revoked"] as const;
type Filter = (typeof FILTERS)[number];

type Row = Awaited<ReturnType<typeof getTestAccountsPanel>>["rows"][number];

function remaining(row: Row) {
  if (row.expiresAt == null) return "Sem expiração";
  if (row.msLeft == null || row.msLeft <= 0) return "Expirado";
  const hours = Math.floor(row.msLeft / 3600000);
  if (hours < 24) return `${hours}h restantes`;
  return `${Math.floor(hours / 24)} dias restantes`;
}

function AdminTestAccounts() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<"created" | "name" | "expires" | "status">("created");
  const [token, setToken] = useState<string | null>(null);
  const [approving, setApproving] = useState<Row | null>(null);
  const [approveDays, setApproveDays] = useState("30");
  const [approveHours, setApproveHours] = useState("0");
  const [approveDate, setApproveDate] = useState("");
  const [approveNoExpiry, setApproveNoExpiry] = useState(false);
  const [trialTarget, setTrialTarget] = useState<Row | null>(null);
  const [trialDate, setTrialDate] = useState("");
  const [historyFor, setHistoryFor] = useState<Row | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ["test-accounts"], queryFn: () => getTestAccountsPanel() });
  const [settings, setSettings] = useState<null | typeof data extends never ? never : any>(null);

  const current = settings ?? data?.settings ?? null;

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["test-accounts"] });
  };

  const run = <T,>(fn: (input: T) => Promise<unknown>, success: string) =>
    useMutationLike(fn, success, invalidate);

  const generate = useMutation({
    mutationFn: () => generateTestInvite({ data: {} }),
    onSuccess: async (result) => {
      setToken(result.token);
      await invalidate();
      toast.success("Novo link gerado. O link anterior foi invalidado.");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao gerar link"),
  });

  const revoke = useMutation({
    mutationFn: () => revokeTestInvite(),
    onSuccess: async () => {
      setToken(null);
      await invalidate();
      toast.success("Convite revogado");
    },
  });

  const approve = useMutation({
    mutationFn: () =>
      approveTestRequest({
        data: {
          id: approving!.id,
          ...(approveNoExpiry
            ? { noExpiration: true }
            : approveDate
              ? { expiresAt: new Date(approveDate).toISOString() }
              : { days: Number(approveDays) || 0, hours: Number(approveHours) || 0 }),
        },
      }),
    onSuccess: async () => {
      setApproving(null);
      await invalidate();
      toast.success("Conta de teste aprovada");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao aprovar"),
  });

  const reject = useMutation({
    mutationFn: (id: string) => rejectTestRequest({ data: { id } }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Solicitação recusada");
    },
  });

  const status = useMutation({
    mutationFn: (input: { id: string; status: "active" | "suspended" | "revoked" }) =>
      setTestAccountStatus({ data: input }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Status atualizado");
    },
  });

  const trial = useMutation({
    mutationFn: (input: { id: string; deltaDays?: number; expiresAt?: string; noExpiration?: boolean }) =>
      updateTestTrial({ data: input }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Prazo atualizado");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao alterar prazo"),
  });

  const saveSettings = useMutation({
    mutationFn: () => updateTestSettings({ data: current }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Configurações salvas");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Falha ao salvar"),
  });

  const history = useQuery({
    queryKey: ["test-account-history", historyFor?.id],
    queryFn: () => getTestAccountHistory({ data: { id: historyFor!.id } }),
    enabled: historyFor !== null,
  });

  const rows = useMemo(() => {
    const list = (data?.rows ?? []).filter((r) => filter === "all" || r.status === filter);
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "status") return a.status.localeCompare(b.status);
      if (sort === "expires") return (a.msLeft ?? Infinity) - (b.msLeft ?? Infinity);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return sorted;
  }, [data, filter, sort]);

  const inviteUrl = token ? `${window.location.origin}/convite-teste/${token}` : null;

  return (
    <AdminShell title="Contas de Teste" subtitle="Convites controlados, aprovação manual e prazo por conta">
      {isLoading || !data ? (
        <p className="text-sm text-slate-400">Carregando…</p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <AdminCard label="Total" value={data.totals.total} />
            <AdminCard label="Ativas" value={data.totals.active} />
            <AdminCard label="Pendentes" value={data.totals.pending} />
            <AdminCard label="Expirando em 7 dias" value={data.totals.expiringIn7Days} />
            <AdminCard label="Expiradas" value={data.totals.expired} />
          </div>

          {data.totals.expiringIn7Days > 0 && (
            <button
              onClick={() => setSort("expires")}
              className="flex w-full items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-left text-sm text-amber-300"
            >
              <AlertTriangle className="h-4 w-4" />
              {data.totals.expiringIn7Days} conta(s) de teste expiram nos próximos 7 dias
            </button>
          )}

          {/* Convite */}
          <section className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">Convite de teste</h2>
                <p className="text-xs text-slate-400">
                  {data.invite
                    ? `Ativo · criado em ${new Date(data.invite.createdAt).toLocaleDateString("pt-BR")} · atualizado em ${new Date(
                        data.invite.updatedAt,
                      ).toLocaleDateString("pt-BR")} · ${data.invite.signupCount}/${data.invite.maxSignups} inscrições`
                    : "Nenhum convite ativo no momento."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {inviteUrl && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(inviteUrl);
                      toast.success("Link copiado");
                    }}
                  >
                    <Copy className="mr-2 h-4 w-4" /> Copiar link
                  </Button>
                )}
                <Button onClick={() => generate.mutate()} disabled={generate.isPending}>
                  <RefreshCw className="mr-2 h-4 w-4" /> Gerar novo link
                </Button>
                {data.invite && (
                  <Button variant="destructive" onClick={() => revoke.mutate()} disabled={revoke.isPending}>
                    <Ban className="mr-2 h-4 w-4" /> Revogar link
                  </Button>
                )}
              </div>
            </div>

            {inviteUrl ? (
              <p className="mt-3 break-all rounded-lg bg-black/30 p-3 font-mono text-xs text-slate-300">{inviteUrl}</p>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                O link completo aparece apenas no momento em que é gerado, por segurança. Gere um novo link para
                compartilhar.
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Solicitações: {data.totals.total} · Aprovadas: {data.totals.active} · Pendentes: {data.totals.pending}
            </p>
          </section>

          {/* Configurações globais */}
          {current && (
            <section className="rounded-xl border border-white/10 bg-white/5 p-4">
              <h2 className="mb-3 text-sm font-semibold">Configurações das contas de teste</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-400">Prazo padrão (dias)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={current.defaultTrialDays}
                    onChange={(e) => setSettings({ ...current, defaultTrialDays: Number(e.target.value) })}
                    className="border-white/10 bg-white/5 text-slate-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-400">Limite de contas</Label>
                  <Input
                    type="number"
                    min={1}
                    value={current.maxAccounts}
                    onChange={(e) => setSettings({ ...current, maxAccounts: Number(e.target.value) })}
                    className="border-white/10 bg-white/5 text-slate-100"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2">
                  <span className="text-xs text-slate-300">Aprovação obrigatória</span>
                  <Switch
                    checked={current.requireApproval}
                    onCheckedChange={(v) => setSettings({ ...current, requireApproval: v })}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2">
                  <span className="text-xs text-slate-300">Múltiplas contas por e-mail</span>
                  <Switch
                    checked={current.allowMultiplePerEmail}
                    onCheckedChange={(v) => setSettings({ ...current, allowMultiplePerEmail: v })}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2">
                  <span className="text-xs text-slate-300">Permitir novo convite</span>
                  <Switch
                    checked={current.allowNewInvite}
                    onCheckedChange={(v) => setSettings({ ...current, allowNewInvite: v })}
                  />
                </div>
              </div>
              <Button className="mt-3" onClick={() => saveSettings.mutate()} disabled={saveSettings.isPending}>
                Salvar configurações
              </Button>
            </section>
          )}

          {/* Tabela */}
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((key) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs",
                  filter === key ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-slate-400",
                )}
              >
                {key === "all" ? "Todas" : STATUS_LABEL[key]}
              </button>
            ))}
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="ml-auto rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-300"
            >
              <option value="created">Ordenar por criação</option>
              <option value="name">Ordenar por nome</option>
              <option value="expires">Ordenar por expiração</option>
              <option value="status">Ordenar por status</option>
            </select>
          </div>

          {rows.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhuma conta de teste nesta visão.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Usuário</th>
                    <th className="px-4 py-3">Empresa</th>
                    <th className="px-4 py-3">E-mail</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Criado em</th>
                    <th className="px-4 py-3">Expiração</th>
                    <th className="px-4 py-3">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-t border-white/5 align-top">
                      <td className="px-4 py-3 font-medium">{row.name}</td>
                      <td className="px-4 py-3 text-slate-300">{row.company}</td>
                      <td className="px-4 py-3 text-slate-400">{row.email}</td>
                      <td className="px-4 py-3">{STATUS_LABEL[row.status] ?? row.status}</td>
                      <td className="px-4 py-3 text-slate-400">
                        {new Date(row.createdAt).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="px-4 py-3 text-slate-400">{remaining(row)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2 text-xs">
                          {row.status === "pending" ? (
                            <>
                              <button className="text-emerald-400 hover:underline" onClick={() => setApproving(row)}>
                                Aprovar
                              </button>
                              <button className="text-red-400 hover:underline" onClick={() => reject.mutate(row.id)}>
                                Recusar
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                className="text-slate-300 hover:underline"
                                onClick={() => {
                                  setTrialTarget(row);
                                  setTrialDate("");
                                }}
                              >
                                Alterar prazo
                              </button>
                              {row.status === "suspended" || row.status === "revoked" ? (
                                <button
                                  className="text-emerald-400 hover:underline"
                                  onClick={() => status.mutate({ id: row.id, status: "active" })}
                                >
                                  Reativar
                                </button>
                              ) : (
                                <button
                                  className="text-amber-400 hover:underline"
                                  onClick={() => {
                                    if (confirm("Suspender esta conta de teste?"))
                                      status.mutate({ id: row.id, status: "suspended" });
                                  }}
                                >
                                  Suspender
                                </button>
                              )}
                              <button
                                className="text-red-400 hover:underline"
                                onClick={() => {
                                  if (confirm("Revogar o acesso desta conta? Os dados serão preservados."))
                                    status.mutate({ id: row.id, status: "revoked" });
                                }}
                              >
                                Revogar
                              </button>
                            </>
                          )}
                          <button className="text-slate-400 hover:underline" onClick={() => setHistoryFor(row)}>
                            Histórico
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Aprovação */}
      <Dialog open={approving !== null} onOpenChange={(open) => !open && setApproving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aprovar conta de teste</DialogTitle>
            <DialogDescription>Defina o prazo do teste de {approving?.name}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Dias</Label>
                <Input type="number" min={0} value={approveDays} onChange={(e) => setApproveDays(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Horas</Label>
                <Input type="number" min={0} value={approveHours} onChange={(e) => setApproveHours(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Ou data/hora específica</Label>
              <Input type="datetime-local" value={approveDate} onChange={(e) => setApproveDate(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={approveNoExpiry}
                onChange={(e) => setApproveNoExpiry(e.target.checked)}
              />
              Sem expiração
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproving(null)}>
              Cancelar
            </Button>
            <Button onClick={() => approve.mutate()} disabled={approve.isPending}>
              Aprovar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Prazo */}
      <Dialog open={trialTarget !== null} onOpenChange={(open) => !open && setTrialTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Alterar prazo</DialogTitle>
            <DialogDescription>
              {trialTarget?.name} — {trialTarget ? remaining(trialTarget) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {[1, 7, 15, 30].map((d) => (
                <Button
                  key={`plus-${d}`}
                  variant="outline"
                  size="sm"
                  onClick={() => trial.mutate({ id: trialTarget!.id, deltaDays: d })}
                >
                  +{d} dia{d > 1 ? "s" : ""}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {[1, 7, 15].map((d) => (
                <Button
                  key={`minus-${d}`}
                  variant="outline"
                  size="sm"
                  onClick={() => trial.mutate({ id: trialTarget!.id, deltaDays: -d })}
                >
                  -{d} dia{d > 1 ? "s" : ""}
                </Button>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label>Definir nova data</Label>
              <Input type="datetime-local" value={trialDate} onChange={(e) => setTrialDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter className="flex-wrap gap-2">
            <Button variant="outline" onClick={() => trial.mutate({ id: trialTarget!.id, noExpiration: true })}>
              Sem expiração
            </Button>
            <Button
              disabled={!trialDate}
              onClick={() => trial.mutate({ id: trialTarget!.id, expiresAt: new Date(trialDate).toISOString() })}
            >
              Salvar data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Histórico */}
      <Dialog open={historyFor !== null} onOpenChange={(open) => !open && setHistoryFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Histórico — {historyFor?.name}</DialogTitle>
            <DialogDescription>Registro completo das alterações administrativas.</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto text-sm">
            {history.isLoading ? (
              <p className="text-muted-foreground">Carregando…</p>
            ) : (history.data ?? []).length === 0 ? (
              <p className="text-muted-foreground">Nenhum registro.</p>
            ) : (
              (history.data ?? []).map((event) => (
                <div key={event.id} className="rounded-lg border p-2">
                  <p className="text-xs text-muted-foreground">
                    {new Date(event.created_at).toLocaleString("pt-BR")}
                  </p>
                  <p>
                    {event.action}
                    {event.old_value || event.new_value
                      ? ` — de ${event.old_value ?? "—"} para ${event.new_value ?? "—"}`
                      : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}

/** Placeholder para manter a assinatura de utilidades locais sem hooks condicionais. */
function useMutationLike<T>(_fn: (input: T) => Promise<unknown>, _success: string, _after: () => Promise<void>) {
  return null;
}
