import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { formatCurrency } from "@/components/ui-bits";
import { listGoals, saveGoal } from "@/lib/intelligence.functions";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const currentMonth = () => new Date().toISOString().slice(0, 7);

/** Metas financeiras por mês (receita, MRR, lucro, margem e novos clientes). */
export function FinanceGoals() {
  const queryClient = useQueryClient();
  const list = useServerFn(listGoals);
  const save = useServerFn(saveGoal);
  const { data, isLoading } = useQuery({ queryKey: ["finance-goals"], queryFn: () => list() });

  const [month, setMonth] = useState(currentMonth());
  const [form, setForm] = useState({ revenue_goal: "", mrr_goal: "", profit_goal: "", margin_goal: "", new_clients_goal: "" });

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          month,
          revenue_goal: form.revenue_goal === "" ? null : Number(form.revenue_goal),
          mrr_goal: form.mrr_goal === "" ? null : Number(form.mrr_goal),
          profit_goal: form.profit_goal === "" ? null : Number(form.profit_goal),
          margin_goal: form.margin_goal === "" ? null : Number(form.margin_goal),
          new_clients_goal: form.new_clients_goal === "" ? null : Number(form.new_clients_goal),
        },
      }),
    onSuccess: () => {
      toast.success("Meta salva");
      queryClient.invalidateQueries({ queryKey: ["finance-goals"] });
      queryClient.invalidateQueries({ queryKey: ["executive-dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const field = (key: keyof typeof form, label: string, placeholder: string) => (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        inputMode="decimal"
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
      />
    </div>
  );

  return (
    <div className="space-y-6">
      <section className="card-soft space-y-4 p-5">
        <p className="text-sm font-semibold">Definir meta do mês</p>
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <div className="space-y-1">
            <Label className="text-xs">Mês</Label>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </div>
          {field("revenue_goal", "Receita (R$)", "100000")}
          {field("mrr_goal", "MRR (R$)", "80000")}
          {field("profit_goal", "Lucro (R$)", "40000")}
          {field("margin_goal", "Margem (%)", "40")}
          {field("new_clients_goal", "Novos clientes", "10")}
        </div>
        <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
          Salvar meta
        </Button>
      </section>

      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : (
        <section className="card-soft overflow-x-auto p-0">
          <p className="border-b border-border px-4 py-3 text-sm font-semibold">Metas cadastradas</p>
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Mês</th>
                <th className="px-4 py-3 text-right">Receita</th>
                <th className="px-4 py-3 text-right">MRR</th>
                <th className="px-4 py-3 text-right">Lucro</th>
                <th className="px-4 py-3 text-right">Margem</th>
                <th className="px-4 py-3 text-right">Novos clientes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data ?? []).map((g: any) => (
                <tr key={g.id}>
                  <td className="px-4 py-3">{String(g.month).slice(0, 7)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{g.revenue_goal ? formatCurrency(Number(g.revenue_goal)) : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{g.mrr_goal ? formatCurrency(Number(g.mrr_goal)) : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{g.profit_goal ? formatCurrency(Number(g.profit_goal)) : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{g.margin_goal ? `${Number(g.margin_goal).toFixed(1)}%` : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{g.new_clients_goal ?? "—"}</td>
                </tr>
              ))}
              {(data ?? []).length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-center text-muted-foreground" colSpan={6}>
                    Nenhuma meta cadastrada ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
