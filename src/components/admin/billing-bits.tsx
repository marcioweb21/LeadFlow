import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/admin/billing", label: "Visão geral", exact: true },
  { to: "/admin/billing/subscriptions", label: "Assinaturas", exact: false },
  { to: "/admin/billing/plans", label: "Planos", exact: false },
  { to: "/admin/billing/payments", label: "Pagamentos", exact: false },
  { to: "/admin/billing/delinquency", label: "Inadimplência", exact: false },
  { to: "/admin/billing/providers", label: "Provedores", exact: false },
  { to: "/admin/billing/webhooks", label: "Logs de webhooks", exact: false },
  { to: "/admin/billing/settings", label: "Configurações", exact: false },
] as const;

/** Navegação interna da área de cobrança. */
export function BillingTabs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="mb-6 flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
      {TABS.map((tab) => {
        const active = tab.exact ? pathname === tab.to : pathname.startsWith(tab.to);
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm transition-colors",
              active ? "bg-white/10 font-medium text-white" : "text-slate-400 hover:bg-white/5 hover:text-white",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BillingEmpty({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-10 text-center text-sm text-slate-400">
      {message}
    </div>
  );
}

const TONE: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-300",
  trialing: "bg-sky-500/15 text-sky-300",
  trial: "bg-sky-500/15 text-sky-300",
  past_due: "bg-amber-500/15 text-amber-300",
  grace_period: "bg-orange-500/15 text-orange-300",
  restricted: "bg-orange-500/15 text-orange-300",
  suspended: "bg-red-500/15 text-red-300",
  canceled: "bg-slate-500/15 text-slate-300",
  expired: "bg-slate-500/15 text-slate-300",
  received: "bg-emerald-500/15 text-emerald-300",
  confirmed: "bg-emerald-500/15 text-emerald-300",
  pending: "bg-sky-500/15 text-sky-300",
  overdue: "bg-red-500/15 text-red-300",
  refunded: "bg-violet-500/15 text-violet-300",
  failed: "bg-red-500/15 text-red-300",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", TONE[status] ?? "bg-white/10 text-slate-300")}>
      {label}
    </span>
  );
}

export function BillingTable({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/5">
      <table className="w-full min-w-[820px] text-sm">
        <thead className="border-b border-white/10 text-left text-xs uppercase tracking-wider text-slate-400">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">{children}</tbody>
      </table>
    </div>
  );
}

export function money(value: number | null | undefined) {
  return Number(value ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function shortDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("pt-BR");
}
