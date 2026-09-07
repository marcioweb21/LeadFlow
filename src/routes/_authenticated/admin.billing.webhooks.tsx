import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin/admin-shell";
import { BillingEmpty, BillingTable, BillingTabs, StatusBadge } from "@/components/admin/billing-bits";
import { listWebhookEvents } from "@/lib/billing/providers.functions";

export const Route = createFileRoute("/_authenticated/admin/billing/webhooks")({
  head: () => ({
    meta: [
      { title: "Logs de webhooks — Lead Flow" },
      { name: "description", content: "Eventos recebidos dos gateways de pagamento, status de processamento e erros." },
      { property: "og:title", content: "Logs de webhooks — Lead Flow" },
      { property: "og:description", content: "Histórico de eventos de cobrança recebidos pelo Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WebhookLogs,
});

function fullDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("pt-BR");
}

function WebhookLogs() {
  const { data, isLoading } = useQuery({ queryKey: ["billing-webhook-events"], queryFn: () => listWebhookEvents() });
  const rows = data?.rows ?? [];

  return (
    <AdminShell title="Logs de webhooks" subtitle="Eventos recebidos dos gateways">
      <BillingTabs />
      {isLoading ? (
        <div className="text-sm text-slate-400">Carregando…</div>
      ) : rows.length === 0 ? (
        <BillingEmpty message="Nenhum evento recebido até agora." />
      ) : (
        <BillingTable head={["Data", "Provider", "Evento", "Evento interno", "ID", "Status", "Erro"]}>
          {rows.map((row: any) => (
            <tr key={row.id}>
              <td className="px-4 py-3 text-slate-300">{fullDate(row.received_at ?? row.created_at)}</td>
              <td className="px-4 py-3">{row.provider}</td>
              <td className="px-4 py-3">{row.event_type}</td>
              <td className="px-4 py-3 text-slate-400">{row.normalized_type ?? "—"}</td>
              <td className="px-4 py-3 text-slate-500">{row.event_id}</td>
              <td className="px-4 py-3">
                <StatusBadge
                  status={row.processed ? "received" : row.error_message ? "failed" : "pending"}
                  label={row.processed ? "Processado" : row.error_message ? "Erro" : "Pendente"}
                />
              </td>
              <td className="px-4 py-3 text-slate-400">{row.error_message ?? "—"}</td>
            </tr>
          ))}
        </BillingTable>
      )}
    </AdminShell>
  );
}
