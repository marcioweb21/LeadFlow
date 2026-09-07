import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin/admin-shell";
import { BillingEmpty, BillingTable, BillingTabs, StatusBadge, money, shortDate } from "@/components/admin/billing-bits";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PAYMENT_LABEL, listBillingPayments } from "@/lib/billing.functions";

export const Route = createFileRoute("/_authenticated/admin/billing/payments")({
  head: () => ({
    meta: [
      { title: "Pagamentos — Cobrança Lead Flow" },
      { name: "description", content: "Histórico de pagamentos das assinaturas dos clientes do Lead Flow." },
      { property: "og:title", content: "Pagamentos — Cobrança Lead Flow" },
      { property: "og:description", content: "Valores, vencimentos e situação dos pagamentos do Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BillingPayments,
});

const METHOD_LABEL: Record<string, string> = {
  credit_card: "Cartão de crédito",
  pix: "Pix",
  boleto: "Boleto",
  other: "Outro",
};

const FILTERS = [
  { key: "all", label: "Todos" },
  { key: "received", label: "Pagos" },
  { key: "pending", label: "Pendentes" },
  { key: "overdue", label: "Atrasados" },
  { key: "canceled", label: "Cancelados" },
  { key: "refunded", label: "Reembolsados" },
  { key: "failed", label: "Falhos" },
] as const;

function BillingPayments() {
  const [filter, setFilter] = useState<string>("all");
  const [detail, setDetail] = useState<any | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["billing-payments"], queryFn: () => listBillingPayments() });

  const rows = useMemo(() => {
    const list = data?.rows ?? [];
    if (filter === "all") return list;
    if (filter === "received") return list.filter((p: any) => p.status === "received" || p.status === "confirmed");
    return list.filter((p: any) => p.status === filter);
  }, [data, filter]);

  return (
    <AdminShell title="Pagamentos" subtitle="Histórico financeiro das assinaturas">
      <BillingTabs />

      <div className="mb-4 flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={
              filter === f.key
                ? "rounded-lg bg-white/10 px-3 py-1.5 text-sm font-medium text-white"
                : "rounded-lg px-3 py-1.5 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-sm text-slate-400">Carregando…</div>
      ) : rows.length === 0 ? (
        <BillingEmpty message="Nenhum pagamento registrado." />
      ) : (
        <BillingTable head={["Cliente", "Plano", "Valor", "Método", "Vencimento", "Pagamento", "Status", ""]}>
          {rows.map((p: any) => (
            <tr key={p.id} className="hover:bg-white/5">
              <td className="px-4 py-3">{p.organizations?.name ?? "—"}</td>
              <td className="px-4 py-3 text-slate-400">{p.plans?.name ?? "—"}</td>
              <td className="px-4 py-3">{money(p.amount)}</td>
              <td className="px-4 py-3 text-slate-400">{METHOD_LABEL[p.payment_method] ?? "—"}</td>
              <td className="px-4 py-3 text-slate-400">{shortDate(p.due_date)}</td>
              <td className="px-4 py-3 text-slate-400">{shortDate(p.paid_at)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={p.status} label={PAYMENT_LABEL[p.status] ?? p.status} />
              </td>
              <td className="px-4 py-3 text-right">
                <Button size="sm" variant="ghost" onClick={() => setDetail(p)}>
                  Detalhes
                </Button>
              </td>
            </tr>
          ))}
        </BillingTable>
      )}

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detalhes do pagamento</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-1 text-sm">
              <Line label="Cliente" value={detail.organizations?.name ?? "—"} />
              <Line label="Plano" value={detail.plans?.name ?? "—"} />
              <Line label="Valor" value={money(detail.amount)} />
              <Line label="Método" value={METHOD_LABEL[detail.payment_method] ?? "—"} />
              <Line label="Situação" value={PAYMENT_LABEL[detail.status] ?? detail.status} />
              <Line label="Vencimento" value={shortDate(detail.due_date)} />
              <Line label="Pago em" value={shortDate(detail.paid_at)} />
              <Line label="Atrasado desde" value={shortDate(detail.overdue_at)} />
              <Line label="Provider" value={detail.provider ?? "—"} />
              <Line label="ID no provedor" value={detail.provider_payment_id ?? "—"} />
              <Line label="Registrado em" value={shortDate(detail.created_at)} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
