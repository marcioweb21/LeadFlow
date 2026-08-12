import { useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  LayoutDashboard,
  Users,
  KanbanSquare,
  CheckSquare,
  FileQuestion,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeft,
  Menu,
  Building2,
  Sparkles,
  CalendarClock,
  CalendarDays,
  Zap,
  BarChart3,
  Plug,

} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getWorkspace, bootstrapOrganization } from "@/lib/org.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const workspaceQuery = {
  queryKey: ["workspace"],
  queryFn: () => getWorkspace(),
};

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/leads", label: "Leads", icon: Users },
  { to: "/pipeline", label: "Pipeline", icon: KanbanSquare },
  { to: "/tarefas", label: "Tarefas", icon: CheckSquare },
  { to: "/agendamentos", label: "Agendamentos", icon: CalendarClock },
  { to: "/calendario", label: "Calendário", icon: CalendarDays },
  { to: "/quizzes", label: "Quizzes", icon: FileQuestion },
  { to: "/automacoes", label: "Automações", icon: Zap },
  { to: "/analytics", label: "Visão do negócio", icon: BarChart3 },
  { to: "/integracoes", label: "Integrações", icon: Plug },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;


function OnboardingCard({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const bootstrap = useServerFn(bootstrapOrganization);
  const mutation = useMutation({
    mutationFn: (orgName: string) => bootstrap({ data: { name: orgName, seedDemo: true } }),
    onSuccess: () => {
      toast.success("Organização criada com dados de demonstração");
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="card-soft w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold">Crie sua organização</h1>
            <p className="text-sm text-muted-foreground">Passo 1 de 1 para começar a operar.</p>
          </div>
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="org">Nome da agência</Label>
            <Input id="org" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Growth Labs" />
          </div>
          <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            Criaremos sua pipeline padrão, motivos de perda, um quiz publicado e dados de demonstração marcados como
            demo — você pode removê-los a qualquer momento em Configurações.
          </p>
          <Button className="w-full" disabled={name.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate(name.trim())}>
            {mutation.isPending ? "Criando..." : "Criar organização"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data, isLoading, refetch } = useQuery(workspaceQuery);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Carregando…</div>
    );
  }

  if (!data?.organization) {
    return <OnboardingCard onDone={() => refetch()} />;
  }

  const signOut = async () => {
    await supabase.auth.signOut();
    queryClient.clear();
    navigate({ to: "/auth" });
  };

  const sidebar = (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-sidebar-border bg-sidebar transition-all",
        collapsed ? "w-[72px]" : "w-64",
      )}
    >
      <div className="flex h-16 items-center gap-2 px-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Sparkles className="h-4 w-4" />
        </span>
        {!collapsed && <span className="truncate text-sm font-semibold text-sidebar-foreground">Operação Comercial</span>}
        <button
          className="ml-auto hidden rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent lg:block"
          onClick={() => setCollapsed((c) => !c)}
          aria-label="Recolher menu"
        >
          {collapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV.map((item) => {
          const active = pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && item.label}
            </Link>
          );
        })}
        {!collapsed && (
          <div className="pt-4">
            <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground/70">Próximas fases</p>
            {SOON.map((s) => (
              <span key={s} className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-1.5 text-sm text-muted-foreground/50">
                {s}
                <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px]">em breve</span>
              </span>
            ))}
          </div>
        )}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className={cn("flex items-center gap-3 rounded-lg px-2 py-2", collapsed && "justify-center")}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
            {(data.profile?.full_name ?? "U").slice(0, 1).toUpperCase()}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{data.profile?.full_name ?? data.profile?.email}</p>
              <p className="truncate text-xs text-muted-foreground">{data.organization.name}</p>
            </div>
          )}
          {!collapsed && (
            <button onClick={signOut} className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent" aria-label="Sair">
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <div className="hidden lg:block">{sidebar}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full">{sidebar}</div>
          <div className="flex-1 bg-foreground/20" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur lg:px-8">
          <button className="rounded-md p-2 hover:bg-muted lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        </header>
        <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
