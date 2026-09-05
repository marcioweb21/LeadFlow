import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import {
  listContracts,
  listCostCenters,
  listServices,
  upsertContract,
  upsertCostCenter,
  upsertService,
} from "@/lib/management.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/contratos")({
  head: () => ({
    meta: [
      { title: "Contratos e Serviços — LeadFlow" },
      {
        name: "description",
        content: "Catálogo de serviços, contratos por cliente e centros de custo que alimentam o financeiro da agência.",
      },
      { property: "og:title", content: "Contratos e Serviços" },
      { property: "og:description", content: "Serviços, contratos recorrentes e centros de custo do workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContractsPage,
});

const BILLING = [
  { value: "monthly", label: "Mensal" },
  { value: "quarterly", label: "Trimestral" },
  { value: "semiannual", label: "Semestral" },
  { value: "annual", label: "Anual" },
  { value: "one_off", label: "Pontual" },
] as const;

type Billing = (typeof BILLING)[number]["value"];

const STATUS = [
  { value: "active", label: "Ativo" },
  { value: "paused", label: "Pausado" },
  { value: "delinquent", label: "Inadimplente" },
  { value: "ended", label: "Encerrado" },
  { value: "cancelled", label: "Cancelado" },
] as const;

function ContractsPage() {
  return (
    <AppShell title="Contratos e Serviços" subtitle="Base contratual que alimenta receita, MRR e financeiro.">
      <Tabs defaultValue="contracts" className="space-y-5">
        <TabsList>
          <TabsTrigger value="contracts">Contratos</TabsTrigger>
          <TabsTrigger value="services">Serviços</TabsTrigger>
          <TabsTrigger value="costs">Centros de custo</TabsTrigger>
        </TabsList>
        <TabsContent value="contracts">
          <ContractsTab />
        </TabsContent>
        <TabsContent value="services">
          <ServicesTab />
        </TabsContent>
        <TabsContent value="costs">
          <CostCentersTab />
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}

function ContractsTab() {
  const list = useServerFn(listContracts);
  const { data } = useQuery({ queryKey: ["contracts"], queryFn: () => list() });
  const active = (data?.contracts ?? []).filter((c) => c.status === "active");
  const monthly: Record<string, number> = { monthly: 1, quarterly: 1 / 3, semiannual: 1 / 6, annual: 1 / 12, one_off: 0 };
  const mrr = active.reduce((a, c) => a + Number(c.amount ?? 0) * (monthly[c.billing_type] ?? 0), 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Contratos ativos" value={String(active.length)} />
        <StatCard label="MRR contratado" value={formatCurrency(mrr)} />
        <StatCard label="Total de contratos" value={String(data?.contracts.length ?? 0)} />
      </div>

      <div className="flex justify-end">
        <ContractDialog clients={data?.clients ?? []} services={data?.services ?? []} />
      </div>

      {(data?.contracts.length ?? 0) === 0 ? (
        <EmptyState title="Nenhum contrato" description="Cadastre contratos para calcular MRR e receita recorrente." />
      ) : (
        <div className="card-soft overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Serviço</th>
                <th className="px-4 py-3">Cobrança</th>
                <th className="px-4 py-3">Início</th>
                <th className="px-4 py-3">Fim</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.contracts.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium">{c.clientName}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.serviceName}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {BILLING.find((b) => b.value === c.billing_type)?.label ?? c.billing_type}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{c.start_date}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.end_date ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {STATUS.find((s) => s.value === c.status)?.label ?? c.status}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(Number(c.amount ?? 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ContractDialog({
  clients,
  services,
}: {
  clients: { id: string; name: string }[];
  services: { id: string; name: string }[];
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(upsertContract);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    client_id: "",
    service_id: "",
    amount: "",
    billing_type: "monthly" as Billing,
    start_date: new Date().toISOString().slice(0, 10),
    end_date: "",
    billing_day: "5",
  });

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          client_id: form.client_id,
          service_id: form.service_id || null,
          amount: Number(form.amount || 0),
          billing_type: form.billing_type,
          status: "active" as const,
          start_date: form.start_date,
          end_date: form.end_date,
          billing_day: Number(form.billing_day || 5),
        },
      }),
    onSuccess: () => {
      toast.success("Contrato salvo");
      setOpen(false);
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-4 w-4" /> Novo contrato
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo contrato</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Cliente</Label>
            <Select value={form.client_id} onValueChange={(v) => setForm({ ...form, client_id: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Serviço</Label>
            <Select value={form.service_id} onValueChange={(v) => setForm({ ...form, service_id: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Opcional" />
              </SelectTrigger>
              <SelectContent>
                {services.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Valor</Label>
            <Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Cobrança</Label>
            <Select value={form.billing_type} onValueChange={(v) => setForm({ ...form, billing_type: v as Billing })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BILLING.map((b) => (
                  <SelectItem key={b.value} value={b.value}>
                    {b.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Início</Label>
            <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Fim (opcional)</Label>
            <Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
          </div>
        </div>
        <Button disabled={!form.client_id || !form.amount || mutation.isPending} onClick={() => mutation.mutate()}>
          Salvar contrato
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function ServicesTab() {
  const queryClient = useQueryClient();
  const list = useServerFn(listServices);
  const save = useServerFn(upsertService);
  const { data } = useQuery({ queryKey: ["services"], queryFn: () => list() });
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      save({ data: { name, default_price: Number(price || 0), type: "recurring" as const, active: true } }),
    onSuccess: () => {
      setName("");
      setPrice("");
      toast.success("Serviço salvo");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="card-soft p-5">
        <p className="mb-3 text-sm font-semibold">Catálogo de serviços</p>
        {(data?.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum serviço cadastrado.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data?.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <span>{s.name}</span>
                <span className="text-muted-foreground">{formatCurrency(Number(s.default_price ?? 0))}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="card-soft space-y-3 p-5">
        <p className="text-sm font-semibold">Novo serviço</p>
        <div className="space-y-1.5">
          <Label>Nome</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Gestão de tráfego" />
        </div>
        <div className="space-y-1.5">
          <Label>Preço padrão</Label>
          <Input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" />
        </div>
        <Button size="sm" disabled={name.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate()}>
          Adicionar
        </Button>
      </div>
    </div>
  );
}

function CostCentersTab() {
  const queryClient = useQueryClient();
  const list = useServerFn(listCostCenters);
  const save = useServerFn(upsertCostCenter);
  const { data } = useQuery({ queryKey: ["cost-centers"], queryFn: () => list() });
  const [name, setName] = useState("");

  const mutation = useMutation({
    mutationFn: () => save({ data: { name } }),
    onSuccess: () => {
      setName("");
      toast.success("Centro de custo criado");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="card-soft max-w-xl space-y-3 p-5">
      <p className="text-sm font-semibold">Centros de custo</p>
      <p className="text-xs text-muted-foreground">Usados para classificar despesas no módulo financeiro.</p>
      <ul className="divide-y divide-border">
        {data?.map((c) => (
          <li key={c.id} className="py-2 text-sm">
            {c.name}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Marketing" />
        <Button size="sm" disabled={name.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate()}>
          Adicionar
        </Button>
      </div>
    </div>
  );
}
