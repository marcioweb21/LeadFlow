import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/admin-shell";
import { BillingTabs, StatusBadge } from "@/components/admin/billing-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { getBillingSettings, updateBillingSettings } from "@/lib/billing.functions";

export const Route = createFileRoute("/_authenticated/admin/billing/settings")({
  head: () => ({
    meta: [
      { title: "Configurações de cobrança — Lead Flow" },
      { name: "description", content: "Período de carência, comportamento após a carência e provedor de pagamento." },
      { property: "og:title", content: "Configurações de cobrança — Lead Flow" },
      { property: "og:description", content: "Regras de carência e restrição de workspaces do Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BillingSettings,
});

type Form = {
  grace_period_days: string;
  suspend_after_days: string;
  allow_read_when_restricted: boolean;
  allow_write_when_restricted: boolean;
};

function BillingSettings() {
  const queryClient = useQueryClient();
  const save = useServerFn(updateBillingSettings);
  const { data, isLoading } = useQuery({ queryKey: ["billing-settings"], queryFn: () => getBillingSettings() });
  const [form, setForm] = useState<Form | null>(null);

  useEffect(() => {
    if (data?.settings && !form) {
      setForm({
        grace_period_days: String(data.settings.grace_period_days ?? 7),
        suspend_after_days: String(data.settings.suspend_after_days ?? 30),
        allow_read_when_restricted: Boolean(data.settings.allow_read_when_restricted),
        allow_write_when_restricted: Boolean(data.settings.allow_write_when_restricted),
      });
    }
  }, [data, form]);

  const mutation = useMutation({
    mutationFn: (value: Form) =>
      save({
        data: {
          grace_period_days: Number(value.grace_period_days) || 0,
          suspend_after_days: Number(value.suspend_after_days) || 0,
          allow_read_when_restricted: value.allow_read_when_restricted,
          allow_write_when_restricted: value.allow_write_when_restricted,
        } as never,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing-settings"] });
      toast.success("Configurações salvas");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <AdminShell title="Configurações de cobrança" subtitle="Provedor, carência e restrições">
      <BillingTabs />

      {isLoading || !form ? (
        <div className="text-sm text-slate-400">Carregando…</div>
      ) : (
        <div className="grid max-w-4xl gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-white/10 bg-white/5 p-5">
            <h2 className="text-sm font-medium">Provedor de pagamento</h2>
            <div className="mt-3 space-y-2 text-sm text-slate-300">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Provider</span>
                <span className="font-medium">Asaas</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Status</span>
                <StatusBadge
                  status={data?.providerReady ? "active" : "suspended"}
                  label={data?.providerReady ? "Credenciais presentes" : "Não conectado"}
                />
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              As credenciais ficam guardadas apenas no servidor, como segredos <code>ASAAS_API_KEY</code> e{" "}
              <code>ASAAS_WEBHOOK_TOKEN</code>. Nunca são gravadas em tabelas acessíveis pelo cliente nem exibidas aqui.
              A conexão real com o Asaas entra na etapa 2.
            </p>
          </section>

          <section className="rounded-xl border border-white/10 bg-white/5 p-5">
            <h2 className="text-sm font-medium">Inadimplência</h2>
            <div className="mt-3 space-y-3">
              <div className="space-y-1.5">
                <Label>Período de carência (dias)</Label>
                <Input
                  value={form.grace_period_days}
                  onChange={(e) => setForm({ ...form, grace_period_days: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Suspender após (dias sem pagamento)</Label>
                <Input
                  value={form.suspend_after_days}
                  onChange={(e) => setForm({ ...form, suspend_after_days: e.target.value })}
                />
              </div>
              <label className="flex items-center justify-between gap-3 rounded-md bg-white/5 px-3 py-2 text-sm">
                <span className="text-slate-400">Permitir visualização quando restrito</span>
                <Switch
                  checked={form.allow_read_when_restricted}
                  onCheckedChange={(v) => setForm({ ...form, allow_read_when_restricted: v })}
                />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-md bg-white/5 px-3 py-2 text-sm">
                <span className="text-slate-400">Permitir operações quando restrito</span>
                <Switch
                  checked={form.allow_write_when_restricted}
                  onCheckedChange={(v) => setForm({ ...form, allow_write_when_restricted: v })}
                />
              </label>
              <Button disabled={mutation.isPending} onClick={() => mutation.mutate(form)}>
                Salvar configurações
              </Button>
            </div>
          </section>
        </div>
      )}
    </AdminShell>
  );
}
