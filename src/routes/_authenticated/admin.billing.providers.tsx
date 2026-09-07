import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, Loader2, Plug, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { BillingTabs, StatusBadge, shortDate } from "@/components/admin/billing-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  listPaymentProviders,
  savePaymentProviderCredentials,
  setDefaultPaymentProvider,
  setPaymentProviderEnvironment,
  testPaymentProviderConnection,
  testWebhookEndpoint,
} from "@/lib/billing/providers.functions";

export const Route = createFileRoute("/_authenticated/admin/billing/providers")({
  head: () => ({
    meta: [
      { title: "Provedores de pagamento — Lead Flow" },
      {
        name: "description",
        content: "Configure, valide e escolha o gateway de pagamento padrão do Lead Flow sem alterar código.",
      },
      { property: "og:title", content: "Provedores de pagamento — Lead Flow" },
      { property: "og:description", content: "Gateways de pagamento, credenciais, webhooks e provedor padrão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProvidersPage;
});

type ProviderRow = Awaited<ReturnType<typeof listPaymentProviders>>["rows"][number];

function ProvidersPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["payment-providers"], queryFn: () => listPaymentProviders() });
  const [editing, setEditing] = useState<ProviderRow | null>(null);
  const [changeOpen, setChangeOpen] = useState(false);

  const rows = data?.rows ?? [];
  const current = rows.find((r) => r.isDefault) ?? null;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["payment-providers"] });

  const testConnection = useServerFn(testPaymentProviderConnection);
  const testMutation = useMutation({
    mutationFn: (providerId: string) => testConnection({ data: { providerId } as never }),
    onSuccess: (result: { ok: boolean; message: string }) => {
      refresh();
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <AdminShell title="Provedores de pagamento" subtitle="Gateways, credenciais e webhooks">
      <BillingTabs />

      {isLoading ? (
        <div className="text-sm text-slate-400">Carregando…</div>
      ) : (
        <div className="space-y-6">
          <section className="rounded-xl border border-white/10 bg-white/5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-medium">Provedor padrão</h2>
                <p className="mt-1 text-lg font-semibold">{current?.name ?? "Nenhum definido"}</p>
                {current ? (
                  <p className="mt-1 text-xs text-slate-400">
                    Ambiente: {current.environment === "production" ? "Produção" : "Sandbox"}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                {current ? (
                  <StatusBadge status={current.connected ? "active" : "past_due"} label={current.connected ? "Ativo" : "Não validado"} />
                ) : null}
                <Button variant="outline" onClick={() => setChangeOpen(true)}>
                  Alterar provedor
                </Button>
              </div>
            </div>
            <p className="mt-4 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-200">
              Alterar o provedor padrão afeta somente novas assinaturas. Assinaturas existentes continuam vinculadas ao
              provedor original — nenhum registro é migrado automaticamente.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium text-slate-300">Gateways cadastrados</h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {rows.map((provider) => (
                <article key={provider.id} className="rounded-xl border border-white/10 bg-white/5 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="flex items-center gap-2 font-medium">
                        <Plug className="size-4 text-slate-400" />
                        {provider.name}
                        {provider.isDefault ? (
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">padrão</span>
                        ) : null}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        Ambiente: {provider.environment === "production" ? "Produção" : "Sandbox"}
                        {provider.maskedIdentifier ? ` · ${provider.maskedIdentifier}` : ""}
                      </p>
                    </div>
                    <StatusBadge
                      status={provider.connected ? "active" : provider.configured ? "past_due" : "canceled"}
                      label={provider.connected ? "Conectado" : provider.configured ? "Não validado" : "Não configurado"}
                    />
                  </div>

                  {provider.lastTestMessage ? (
                    <p className="mt-3 text-xs text-slate-400">
                      Último teste: {shortDate(provider.lastTestAt)} — {provider.lastTestMessage}
                    </p>
                  ) : null}
                  {provider.lastEventType ? (
                    <p className="mt-1 text-xs text-slate-400">
                      Último evento: {provider.lastEventType} em {shortDate(provider.lastEventAt)}
                    </p>
                  ) : null}
                  {!provider.implemented ? (
                    <p className="mt-3 text-xs text-slate-500">
                      Integração ainda não disponível — a estrutura já aceita este gateway, falta a implementação do
                      adaptador.
                    </p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditing(provider)}>
                      Configurar
                    </Button>
                    {provider.configured ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={testMutation.isPending}
                        onClick={() => testMutation.mutate(provider.id)}
                      >
                        {testMutation.isPending ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : null}
                        Testar conexão
                      </Button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </section>

          {data?.history?.length ? (
            <section className="rounded-xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-sm font-medium">Histórico de troca de provedor</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                {data.history.map((h: any) => (
                  <li key={h.id} className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500">{shortDate(h.created_at)}</span>
                    <span>
                      {h.old_provider ?? "—"} → <strong>{h.new_provider}</strong>
                    </span>
                    {h.reason ? <span className="text-slate-500">· {h.reason}</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}

      {editing ? <ProviderDialog provider={editing} onClose={() => setEditing(null)} onSaved={refresh} /> : null}
      {changeOpen ? (
        <ChangeDefaultDialog rows={rows} current={current} onClose={() => setChangeOpen(false)} onSaved={refresh} />
      ) : null}
    </AdminShell>
  );
}

function ProviderDialog({
  provider,
  onClose,
  onSaved,
}: {
  provider: ProviderRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const save = useServerFn(savePaymentProviderCredentials);
  const setEnv = useServerFn(setPaymentProviderEnvironment);
  const testWebhook = useServerFn(testWebhookEndpoint);
  const [environment, setEnvironment] = useState(provider.environment);
  const [apiKey, setApiKey] = useState("");
  const [webhookToken, setWebhookToken] = useState("");

  const saveMutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          providerId: provider.id,
          environment,
          apiKey: apiKey || undefined,
          webhookToken: webhookToken || undefined,
        } as never,
      }),
    onSuccess: () => {
      toast.success("Credenciais salvas com segurança. Valide a conexão para ativar.");
      onSaved();
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const envMutation = useMutation({
    mutationFn: (value: string) => setEnv({ data: { providerId: provider.id, environment: value } as never }),
    onSuccess: () => {
      toast.success("Ambiente alterado. Confira se as credenciais correspondem.");
      onSaved();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const webhookMutation = useMutation({
    mutationFn: () => testWebhook({ data: { providerId: provider.id } as never }),
    onSuccess: (result: { ok: boolean; message: string }) =>
      result.ok ? toast.success(result.message) : toast.error(result.message),
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : null)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{provider.name}</DialogTitle>
          <DialogDescription>
            As credenciais ficam guardadas apenas no servidor. Depois de salvas nunca são exibidas novamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Ambiente</Label>
            <Select
              value={environment}
              onValueChange={(value) => {
                setEnvironment(value);
                envMutation.mutate(value);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sandbox">Sandbox</SelectItem>
                <SelectItem value="production">Produção</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">
              Cada ambiente tem seu próprio conjunto de credenciais. Ao trocar, confirme que as chaves correspondem ao
              ambiente selecionado.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>{provider.credentialLabels.apiKey}</Label>
            <Input
              value={apiKey}
              type="password"
              autoComplete="off"
              placeholder={provider.maskedIdentifier ?? "Cole a credencial"}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{provider.credentialLabels.webhookToken}</Label>
            <Input
              value={webhookToken}
              type="password"
              autoComplete="off"
              placeholder={provider.configured ? "••••••••••••" : "Cole o token"}
              onChange={(e) => setWebhookToken(e.target.value)}
            />
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <p className="text-xs font-medium text-slate-300">Webhook</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded bg-black/30 px-2 py-1 text-[11px] text-slate-400">
                {provider.webhookUrl}
              </code>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  navigator.clipboard.writeText(provider.webhookUrl);
                  toast.success("URL copiada");
                }}
              >
                <Copy className="size-3.5" />
              </Button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={webhookMutation.isPending} onClick={() => webhookMutation.mutate()}>
                Testar webhook
              </Button>
              <span className="text-[11px] text-slate-500">
                {provider.lastEventType
                  ? `Último evento: ${provider.lastEventType} (${shortDate(provider.lastEventAt)})`
                  : "Nenhum evento recebido"}
              </span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            Salvar credenciais
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ChangeDefaultDialog({
  rows,
  current,
  onClose,
  onSaved,
}: {
  rows: ProviderRow[];
  current: ProviderRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const setDefault = useServerFn(setDefaultPaymentProvider);
  const [selected, setSelected] = useState<string>("");
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () => setDefault({ data: { providerId: selected, reason: reason || undefined } as never }),
    onSuccess: () => {
      toast.success("Provedor padrão atualizado. Assinaturas existentes não foram alteradas.");
      onSaved();
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Alterar provedor de pagamento?</DialogTitle>
          <DialogDescription>
            Esta alteração afetará somente novas assinaturas. Assinaturas existentes continuarão utilizando o provedor
            associado a elas.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="text-sm text-slate-300">
            Provedor atual: <strong>{current?.name ?? "—"}</strong>
          </div>
          <div className="space-y-1.5">
            <Label>Novo provedor</Label>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger>
                <SelectValue placeholder="Selecionar" />
              </SelectTrigger>
              <SelectContent>
                {rows
                  .filter((r) => r.id !== current?.id)
                  .map((r) => (
                    <SelectItem key={r.id} value={r.id} disabled={!r.connected}>
                      {r.name}
                      {r.connected ? "" : " — não validado"}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Motivo (opcional)</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: migração de gateway" />
          </div>
          <p className="flex items-start gap-2 rounded-lg bg-white/5 p-3 text-xs text-slate-400">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            Um provedor só pode virar padrão depois de configurado e com conexão validada.
          </p>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!selected || mutation.isPending} onClick={() => mutation.mutate()}>
            Confirmar alteração
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
