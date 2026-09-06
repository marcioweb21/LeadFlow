import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getPlatformFinance } from "@/lib/platform.functions";
import { AdminCard, AdminShell, formatCurrency } from "@/components/admin/admin-shell";

export const Route = createFileRoute("/_authenticated/admin/finance")({
  head: () => ({
    meta: [
      { title: "Financeiro da plataforma — Lead Flow" },
      { name: "description", content: "Receita recorrente, ticket médio, inadimplência e receita por plano do Lead Flow." },
      { property: "og:title", content: "Financeiro da plataforma — Lead Flow" },
      { property: "og:description", content: "MRR, ARR, ticket médio e receita por plano." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminFinance,
});

function AdminFinance() {
  const { data, isLoading } = useQuery({ queryKey: ["platform-finance"], queryFn: () => getPlatformFinance() });

  return (
    <AdminShell title="Financeiro" subtitle="Calculado a partir das assinaturas reais dos clientes">
      {isLoading || !data ? (
        <p className="text-sm text-slate-400">Carregando…</p>
      ) : (
        <div className="space-y-8">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <AdminCard label="MRR" value={formatCurrency(data.mrr)} />
            <AdminCard label="ARR" value={formatCurrency(data.arr)} />
            <AdminCard label="Ticket médio" value={formatCurrency(data.averageTicket)} />
            <AdminCard label="Em atraso" value={data.pastDue} />
            <AdminCard label="Cancelados" value={data.canceled} />
          </section>

          <section className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="mb-3 text-sm font-medium">Receita por plano</p>
            {!data.hasData || data.revenueByPlan.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhum dado disponível.</p>
            ) : (
              <ul className="space-y-2">
                {data.revenueByPlan.map((row) => (
                  <li key={row.name} className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">{row.name}</span>
                    <span className="font-medium">{formatCurrency(row.value)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AdminShell>
  );
}
