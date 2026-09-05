import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getIntelligenceSettings, saveIntelligenceSettings, runIntelligenceScan } from "@/lib/intelligence.functions";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";

const NUMERIC_FIELDS: { key: string; label: string; help: string }[] = [
  { key: "min_margin_pct", label: "Margem mínima (%)", help: "Abaixo disso o sistema gera alerta de margem." },
  { key: "max_concentration_pct", label: "Concentração máxima por cliente (%)", help: "Participação máxima de um cliente na receita." },
  { key: "critical_churn_pct", label: "Churn crítico (%)", help: "Churn considerado crítico no Health Score." },
  { key: "critical_delinquency_amount", label: "Inadimplência crítica (R$)", help: "Valor vencido que dispara alerta." },
  { key: "contract_warning_days", label: "Aviso de vencimento (dias)", help: "Janela para contratos próximos do fim." },
  { key: "mrr_drop_alert_pct", label: "Queda de MRR que alerta (%)", help: "Variação negativa do MRR que gera alerta." },
  { key: "expense_growth_alert_pct", label: "Crescimento de despesa que alerta (%)", help: "Aumento de despesas mês a mês." },
  { key: "ltv_cac_excellent", label: "LTV:CAC excelente (x)", help: "A partir deste múltiplo a relação é excelente." },
  { key: "ltv_cac_healthy", label: "LTV:CAC saudável (x)", help: "A partir deste múltiplo a relação é saudável." },
  { key: "ltv_cac_warning", label: "LTV:CAC atenção (x)", help: "Abaixo deste múltiplo a relação é crítica." },
  { key: "high_margin_pct", label: "Alta rentabilidade a partir de (%)", help: "Classificação de clientes e serviços." },
  { key: "low_margin_pct", label: "Baixa rentabilidade abaixo de (%)", help: "Classificação de clientes e serviços." },
];

const RULES: { key: string; label: string }[] = [
  { key: "delinquency", label: "Inadimplência acima do limite" },
  { key: "margin", label: "Margem abaixo do mínimo" },
  { key: "negative_cash", label: "Caixa projetado negativo" },
  { key: "concentration", label: "Concentração de receita em um cliente" },
  { key: "mrr_drop", label: "Queda relevante de MRR" },
  { key: "expense_growth", label: "Crescimento de despesas" },
  { key: "contract_expiring", label: "Contrato próximo do vencimento" },
  { key: "churn_risk", label: "Cliente com alto risco de churn" },
];

/** Configurações da camada de inteligência: limites, categorias e regras de alerta. */
export function FinanceIntelligence() {
  const queryClient = useQueryClient();
  const fetchSettings = useServerFn(getIntelligenceSettings);
  const save = useServerFn(saveIntelligenceSettings);
  const scan = useServerFn(runIntelligenceScan);
  const { data, isLoading } = useQuery({ queryKey: ["intelligence-settings"], queryFn: () => fetchSettings() });

  const [form, setForm] = useState<Record<string, number>>({});
  const [cac, setCac] = useState<string[]>([]);
  const [costs, setCosts] = useState<string[]>([]);
  const [rules, setRules] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!data) return;
    const s = data.settings as unknown as Record<string, number>;
    setForm(Object.fromEntries(NUMERIC_FIELDS.map((f) => [f.key, Number(s[f.key] ?? 0)])));
    setCac(data.settings.cac_category_ids ?? []);
    setCosts(data.settings.cost_category_ids ?? []);
    setRules(data.settings.alert_rules ?? {});
  }, [data]);

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          ...(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v)])) as Record<string, number>),
          cac_category_ids: cac,
          cost_category_ids: costs,
          alert_rules: rules,
        },
      }),
    onSuccess: () => {
      toast.success("Configurações salvas");
      queryClient.invalidateQueries({ queryKey: ["intelligence-settings"] });
      queryClient.invalidateQueries({ queryKey: ["executive-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["profitability"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rescan = useMutation({
    mutationFn: () => scan(),
    onSuccess: (r) => {
      toast.success(`${r.created} alerta(s) criado(s), ${r.autoResolved} resolvido(s) automaticamente`);
      queryClient.invalidateQueries({ queryKey: ["sos-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["executive-dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;

  const expenseCategories = (data?.categories ?? []).filter((c) => c.kind !== "income");

  const toggle = (list: string[], setList: (v: string[]) => void, id: string) =>
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <div className="space-y-6">
      <section className="card-soft space-y-4 p-5">
        <p className="text-sm font-semibold">Limites e classificações</p>
        <div className="grid gap-3 md:grid-cols-3">
          {NUMERIC_FIELDS.map((f) => (
            <div key={f.key} className="space-y-1">
              <Label className="text-xs">{f.label}</Label>
              <Input
                type="number"
                inputMode="decimal"
                value={form[f.key] ?? 0}
                onChange={(e) => setForm((s) => ({ ...s, [f.key]: Number(e.target.value) }))}
              />
              <p className="text-[11px] text-muted-foreground">{f.help}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card-soft space-y-3 p-5">
          <p className="text-sm font-semibold">Categorias consideradas no CAC</p>
          <p className="text-xs text-muted-foreground">
            Somente as categorias marcadas entram no cálculo do custo de aquisição. Sem seleção, o CAC fica como
            "dados insuficientes".
          </p>
          <ul className="space-y-2">
            {expenseCategories.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={cac.includes(c.id)} onCheckedChange={() => toggle(cac, setCac, c.id)} id={`cac-${c.id}`} />
                <Label htmlFor={`cac-${c.id}`} className="font-normal">
                  {c.name}
                </Label>
              </li>
            ))}
            {expenseCategories.length === 0 && <li className="text-sm text-muted-foreground">Nenhuma categoria de despesa cadastrada.</li>}
          </ul>
        </div>

        <div className="card-soft space-y-3 p-5">
          <p className="text-sm font-semibold">Categorias de custo direto</p>
          <p className="text-xs text-muted-foreground">
            Usadas no cálculo de margem por cliente e por serviço. Sem seleção, todas as despesas são consideradas.
          </p>
          <ul className="space-y-2">
            {expenseCategories.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={costs.includes(c.id)} onCheckedChange={() => toggle(costs, setCosts, c.id)} id={`cost-${c.id}`} />
                <Label htmlFor={`cost-${c.id}`} className="font-normal">
                  {c.name}
                </Label>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card-soft space-y-3 p-5">
        <p className="text-sm font-semibold">Regras de alerta</p>
        <ul className="grid gap-3 md:grid-cols-2">
          {RULES.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
              <span className="text-sm">{r.label}</span>
              <Switch
                checked={rules[r.key] ?? true}
                onCheckedChange={(v) => setRules((s) => ({ ...s, [r.key]: v }))}
              />
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
          Salvar configurações
        </Button>
        <Button variant="outline" disabled={rescan.isPending} onClick={() => rescan.mutate()}>
          Recalcular alertas agora
        </Button>
      </div>
    </div>
  );
}
