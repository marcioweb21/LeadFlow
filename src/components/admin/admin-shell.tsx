import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Building2,
  CreditCard,
  Gauge,
  Layers,
  ReceiptText,
  Settings,
  Users,
  ArrowLeft,
  Wallet,
  FlaskConical,
  BadgeCheck,
  UserCog,
} from "lucide-react";
import { amIPlatformAdmin } from "@/lib/platform.functions";
import { cn } from "@/lib/utils";

export const platformAdminQuery = {
  queryKey: ["platform-admin"],
  queryFn: () => amIPlatformAdmin(),
};

const NAV = [
  { to: "/admin", label: "Visão Geral", icon: Gauge, exact: true },
  { to: "/admin/usuarios", label: "Usuários e acessos", icon: UserCog, exact: false },
  { to: "/admin/clients", label: "Clientes", icon: Users, exact: false },
  { to: "/admin/workspaces", label: "Workspaces", icon: Building2, exact: false },
  { to: "/admin/veazzy-clients", label: "Clientes Veazzy", icon: BadgeCheck, exact: false },
  { to: "/admin/test-accounts", label: "Contas de Teste", icon: FlaskConical, exact: false },
  { to: "/admin/billing", label: "Billing", icon: Wallet, exact: false },
  { to: "/admin/subscriptions", label: "Assinaturas", icon: ReceiptText, exact: false },
  { to: "/admin/finance", label: "Financeiro", icon: CreditCard, exact: false },
  { to: "/admin/plans", label: "Planos", icon: Layers, exact: false },
  { to: "/admin/settings", label: "Configurações", icon: Settings, exact: false },
] as const;

export interface AdminShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Camada visual da administração do SaaS. O bloqueio real acontece no backend
 * (middleware `requirePlatformAdmin` + políticas do banco); aqui apenas
 * evitamos exibir a interface a quem não é administrador da plataforma.
 */
export function AdminShell({ title, subtitle, actions, children }: AdminShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data, isLoading } = useQuery(platformAdminQuery);

  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Carregando…</div>;
  }

  if (!data?.platformAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-lg font-semibold">Área restrita</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Esta é a administração da plataforma Lead Flow e não faz parte do seu workspace.
        </p>
        <Link to="/dashboard" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Voltar para o meu painel
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <aside className="hidden w-[260px] shrink-0 flex-col border-r border-white/10 bg-slate-900/60 lg:flex">
        <div className="flex h-16 items-center gap-3 px-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-xs font-bold">LF</span>
          <div>
            <p className="text-sm font-semibold leading-tight">Lead Flow</p>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Administração</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  active ? "bg-white/10 font-medium text-white" : "text-slate-400 hover:bg-white/5 hover:text-white",
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao CRM
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-col gap-3 border-b border-white/10 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold">{title}</h1>
            {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
          </div>
          {actions}
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}

export function AdminCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number | null;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
      <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value === null || value === "" ? "Dados insuficientes" : value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function formatCurrency(value: number | null) {
  if (value === null) return null;
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
