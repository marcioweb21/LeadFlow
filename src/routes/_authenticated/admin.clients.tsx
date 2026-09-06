import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listPlatformClients } from "@/lib/platform.functions";
import { AdminShell, formatCurrency } from "@/components/admin/admin-shell";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/clients")({
  head: () => ({
    meta: [
      { title: "Clientes — Administração Lead Flow" },
      { name: "description", content: "Lista de clientes da plataforma Lead Flow com plano, status, usuários e MRR." },
      { property: "og:title", content: "Clientes — Administração Lead Flow" },
      { property: "og:description", content: "Plano, status, usuários, leads e receita de cada cliente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminClients,
});

const STATUS_LABEL: Record<string, string> = {
  trial: "Trial",
  active: "Ativo",
  past_due: "Em atraso",
  suspended: "Suspenso",
  canceled: "Cancelado",
};

const FILTERS = ["all", "active", "trial", "past_due", "suspended", "canceled"] as const;

function AdminClients() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof FILTERS)[number]>("all");
  const { data, isLoading } = useQuery({ queryKey: ["platform-clients"], queryFn: () => listPlatformClients() });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data ?? []).filter((client) => {
      const matchStatus = status === "all" || client.status === status;
      const matchTerm =
        term.length === 0 ||
        [client.name, client.ownerName, client.ownerEmail, client.plan]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term));
      return matchStatus && matchTerm;
    });
  }, [data, search, status]);

  return (
    <AdminShell title="Clientes" subtitle="Cada cliente corresponde a um workspace do Lead Flow">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por empresa, dono, e-mail ou plano"
          className="max-w-xs border-white/10 bg-white/5 text-slate-100 placeholder:text-slate-500"
        />
        {FILTERS.map((key) => (
          <button
            key={key}
            onClick={() => setStatus(key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs",
              status === key ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-slate-400",
            )}
          >
            {key === "all" ? "Todos" : STATUS_LABEL[key]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-400">Carregando…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-400">Nenhum dado disponível.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Empresa</th>
                <th className="px-4 py-3">Dono</th>
                <th className="px-4 py-3">E-mail</th>
                <th className="px-4 py-3">Plano</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Cadastro</th>
                <th className="px-4 py-3">Usuários</th>
                <th className="px-4 py-3">Leads</th>
                <th className="px-4 py-3">MRR</th>
                <th className="px-4 py-3">Próxima cobrança</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((client) => (
                <tr key={client.id} className="border-t border-white/5">
                  <td className="px-4 py-3 font-medium">{client.name}</td>
                  <td className="px-4 py-3 text-slate-300">{client.ownerName ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">{client.ownerEmail ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-300">{client.plan ?? "—"}</td>
                  <td className="px-4 py-3">{STATUS_LABEL[client.status] ?? client.status}</td>
                  <td className="px-4 py-3 text-slate-400">
                    {new Date(client.createdAt).toLocaleDateString("pt-BR")}
                  </td>
                  <td className="px-4 py-3">{client.users}</td>
                  <td className="px-4 py-3">{client.leads}</td>
                  <td className="px-4 py-3">{formatCurrency(client.mrr) ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">
                    {client.nextCharge ? new Date(client.nextCharge).toLocaleDateString("pt-BR") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
