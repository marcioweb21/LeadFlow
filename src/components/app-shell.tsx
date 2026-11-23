import { useState } from "react";
import { Link, Navigate, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  UsersRound,
  Home,
  ChartNoAxesCombined,
  CalendarCheck,
  SquareCheck,
  Workflow,
  ListFilter,
  FileSignature,
  CircleHelp,
  ContactRound,
  Users,
  MessageSquare,
  ClipboardList,
  Calendar,
  GitBranch,
  Briefcase,
  UserCog,
  LifeBuoy,
  TrendingDown,
  TrendingUp,
  LineChart,
  Target,
  Gauge,
  Wallet,
  CheckCircle2,
  FileText,
  Receipt,
  AlertTriangle,
  ArrowLeftRight,
  CreditCard,
  UserMinus,
  History,
  CheckSquare,
  CalendarDays,
  Zap,
  Plug,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeft,
  Menu,
  Building2,
  ChevronDown,
  ChevronsUpDown,
  HelpCircle,
  User,
  SlidersHorizontal,
  LayoutGrid,
} from "lucide-react";
import { myProductsQuery } from "@/lib/flowclean/queries";
import { availableProducts } from "@/lib/platform-products";
import { toast } from "sonner";
import { clearStoredSession } from "@/lib/auth-session";
import { getWorkspace, bootstrapOrganization } from "@/lib/org.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { AccessGuard, myAccessQuery } from "@/components/access-guard";
import { WorkspaceSwitcher } from "@/components/workspace-switcher";
import { BusinessOnboarding } from "@/components/business-onboarding";
import { normalizeWorkspaceType } from "@/lib/workspace-type";
import { TrialBanner, TrialGate } from "@/components/trial-gate";
import type { ModuleKey } from "@/lib/access-control";
import { cn } from "@/lib/utils";
import { InstallAppMenuItem } from "@/components/install-app";

export const workspaceQuery = {
  queryKey: ["workspace"],
  queryFn: () => getWorkspace(),
};

type Role = "admin" | "manager" | "sdr" | "viewer";
type NavItem = { to: string; label: string; icon: typeof Home; roles?: Role[]; module?: ModuleKey };
type NavGroup = { id: string; label: string; items: NavItem[]; collapsible: boolean };

const ALL: Role[] = ["admin", "manager", "sdr", "viewer"];
const LEADERSHIP: Role[] = ["admin", "manager"];
const COMMERCIAL: Role[] = ["admin", "manager", "sdr", "viewer"];

/** Módulo exigido por prefixo de rota — usado no menu e no guard de conteúdo. */
const MODULE_BY_PATH: { prefix: string; module: ModuleKey }[] = [
  { prefix: "/financeiro", module: "finance" },
  { prefix: "/gestao-pessoas", module: "people" },
  { prefix: "/gestao", module: "management" },
  { prefix: "/sos", module: "management" },
  { prefix: "/receita-em-risco", module: "management" },
  { prefix: "/contratos", module: "management" },
  { prefix: "/analytics", module: "management" },
  { prefix: "/clientes", module: "clients" },
  { prefix: "/produtos", module: "management" },
  { prefix: "/automacoes", module: "automations" },
  { prefix: "/integracoes", module: "automations" },
  { prefix: "/configuracoes", module: "settings" },
];

function moduleForPath(pathname: string): ModuleKey | null {
  return MODULE_BY_PATH.find((m) => pathname === m.prefix || pathname.startsWith(m.prefix + "/"))?.module ?? null;
}


const GROUPS: NavGroup[] = [
  {
    id: "principal",
    label: "Menu principal",
    collapsible: false,
    items: [
      { to: "/inicio", label: "Início", icon: Home, roles: ALL },
      { to: "/clientes", label: "Clientes", icon: UsersRound, roles: LEADERSHIP },
    ],
  },
  {
    id: "comercial",
    label: "Comercial",
    collapsible: true,
    items: [
      { to: "/dashboard", label: "Dashboard", icon: ChartNoAxesCombined, roles: COMMERCIAL },
      { to: "/leads", label: "CRM", icon: ContactRound, roles: COMMERCIAL },
      { to: "/conversas", label: "Conversas", icon: MessageSquare, roles: COMMERCIAL },
      { to: "/quizzes", label: "Formulários", icon: FileText, roles: LEADERSHIP },
      { to: "/agendamentos", label: "Agendamentos", icon: CalendarCheck, roles: COMMERCIAL },
      { to: "/pipeline", label: "Pipeline", icon: GitBranch, roles: COMMERCIAL },
      { to: "/agenda", label: "Agenda", icon: CalendarDays, roles: COMMERCIAL },
    ],
  },
  {
    id: "operacao",
    label: "Operação",
    collapsible: true,
    items: [
      { to: "/tarefas", label: "Tarefas", icon: SquareCheck, roles: COMMERCIAL },
      { to: "/calendario", label: "Calendário", icon: Calendar, roles: COMMERCIAL },
      { to: "/automacoes", label: "Automações", icon: Workflow, roles: LEADERSHIP },
      { to: "/integracoes", label: "Integrações", icon: Plug, roles: LEADERSHIP },
      { to: "/configuracoes", label: "Configurações", icon: Settings, roles: LEADERSHIP },
    ],
  },
  {
    id: "gestao",
    label: "Gestão",
    collapsible: true,
    items: [
      { to: "/gestao", label: "Visão do Negócio", icon: ChartNoAxesCombined, roles: LEADERSHIP },
      { to: "/analytics", label: "Funil comercial", icon: ListFilter, roles: LEADERSHIP },
      { to: "/contratos", label: "Contratos e Serviços", icon: FileSignature, roles: LEADERSHIP },
      { to: "/gestao-pessoas", label: "Gestão de Pessoas", icon: UsersRound, roles: LEADERSHIP },
      { to: "/sos", label: "SOS", icon: LifeBuoy, roles: LEADERSHIP },
      { to: "/receita-em-risco", label: "Receita em Risco", icon: TrendingDown, roles: LEADERSHIP },
    ],
  },
  {
    id: "financeiro",
    label: "Financeiro",
    collapsible: true,
    items: [
      { to: "/financeiro/overview", label: "Overview", icon: Wallet, roles: LEADERSHIP },
      { to: "/financeiro/aprovacoes", label: "Aprovações", icon: CheckCircle2, roles: LEADERSHIP },
      { to: "/financeiro/lancamentos", label: "Lançamentos", icon: FileText, roles: LEADERSHIP },
      { to: "/financeiro/a-receber", label: "A Receber", icon: Receipt, roles: LEADERSHIP },
      { to: "/financeiro/inadimplencia", label: "Inadimplência", icon: AlertTriangle, roles: LEADERSHIP },
      { to: "/financeiro/fluxo-de-caixa", label: "Fluxo de Caixa", icon: ArrowLeftRight, roles: LEADERSHIP },
      { to: "/financeiro/despesas", label: "Despesas", icon: CreditCard, roles: LEADERSHIP },
      { to: "/financeiro/clientes", label: "Clientes", icon: UsersRound, roles: LEADERSHIP },
      { to: "/financeiro/rentabilidade", label: "Rentabilidade", icon: TrendingUp, roles: LEADERSHIP },
      { to: "/financeiro/previsao", label: "Previsão", icon: LineChart, roles: LEADERSHIP },
      { to: "/financeiro/metas", label: "Metas", icon: Target, roles: LEADERSHIP },
      { to: "/financeiro/inteligencia", label: "Inteligência", icon: Gauge, roles: LEADERSHIP },
      { to: "/financeiro/churn", label: "Churn", icon: UserMinus, roles: LEADERSHIP },
      { to: "/financeiro/timeline", label: "Timeline", icon: History, roles: LEADERSHIP },
    ],
  },
];

/**
 * Navegação da experiência Business: mesmas páginas, com agrupamento e
 * terminologia universais (sem termos exclusivos de agência).
 */
const BUSINESS_GROUPS: NavGroup[] = [
  {
    id: "principal",
    label: "Menu principal",
    collapsible: false,
    items: [
      { to: "/inicio", label: "Início", icon: Home, roles: ALL },
      { to: "/clientes", label: "Clientes", icon: UsersRound, roles: LEADERSHIP },
    ],
  },
  {
    id: "vendas",
    label: "Vendas",
    collapsible: true,
    items: [
      { to: "/dashboard", label: "Dashboard", icon: ChartNoAxesCombined, roles: COMMERCIAL },
      { to: "/leads", label: "CRM", icon: ContactRound, roles: COMMERCIAL },
      { to: "/conversas", label: "Conversas", icon: MessageSquare, roles: COMMERCIAL },
      { to: "/quizzes", label: "Formulários", icon: FileText, roles: LEADERSHIP },
      { to: "/agendamentos", label: "Agendamentos", icon: CalendarCheck, roles: COMMERCIAL },
      { to: "/pipeline", label: "Pipeline", icon: GitBranch, roles: COMMERCIAL },
      { to: "/agenda", label: "Agenda", icon: CalendarDays, roles: COMMERCIAL },
    ],
  },
  {
    id: "operacao",
    label: "Operação",
    collapsible: true,
    items: [
      { to: "/tarefas", label: "Tarefas", icon: SquareCheck, roles: COMMERCIAL },
      { to: "/calendario", label: "Calendário", icon: Calendar, roles: COMMERCIAL },
      { to: "/automacoes", label: "Automações", icon: Workflow, roles: LEADERSHIP },
      { to: "/integracoes", label: "Integrações", icon: Plug, roles: LEADERSHIP },
    ],
  },
  {
    id: "gestao",
    label: "Gestão",
    collapsible: true,
    items: [
      { to: "/gestao", label: "Visão do Negócio", icon: ChartNoAxesCombined, roles: LEADERSHIP },
      { to: "/gestao-pessoas", label: "Equipe", icon: Users, roles: LEADERSHIP },
      { to: "/produtos", label: "Produtos e Serviços", icon: Briefcase, roles: LEADERSHIP },
      { to: "/contratos", label: "Contratos", icon: FileSignature, roles: LEADERSHIP },
      { to: "/financeiro/metas", label: "Metas", icon: Target, roles: LEADERSHIP },
    ],
  },
  {
    id: "financeiro",
    label: "Financeiro",
    collapsible: true,
    items: [
      { to: "/financeiro/overview", label: "Overview", icon: Wallet, roles: LEADERSHIP },
      { to: "/financeiro/aprovacoes", label: "Aprovações", icon: CheckCircle2, roles: LEADERSHIP },
      { to: "/financeiro/lancamentos", label: "Lançamentos", icon: FileText, roles: LEADERSHIP },
      { to: "/financeiro/a-receber", label: "A Receber", icon: Receipt, roles: LEADERSHIP },
      { to: "/financeiro/inadimplencia", label: "Inadimplência", icon: AlertTriangle, roles: LEADERSHIP },
      { to: "/financeiro/fluxo-de-caixa", label: "Fluxo de Caixa", icon: ArrowLeftRight, roles: LEADERSHIP },
      { to: "/financeiro/despesas", label: "Despesas", icon: CreditCard, roles: LEADERSHIP },
      { to: "/financeiro/clientes", label: "Clientes", icon: UsersRound, roles: LEADERSHIP },
      { to: "/financeiro/rentabilidade", label: "Rentabilidade", icon: TrendingUp, roles: LEADERSHIP },
      { to: "/financeiro/previsao", label: "Previsão", icon: LineChart, roles: LEADERSHIP },
      { to: "/financeiro/inteligencia", label: "Inteligência", icon: Gauge, roles: LEADERSHIP },
      { to: "/financeiro/churn", label: "Churn", icon: UserMinus, roles: LEADERSHIP },
      { to: "/financeiro/timeline", label: "Timeline", icon: History, roles: LEADERSHIP },
    ],
  },
  {
    id: "sistema",
    label: "Sistema",
    collapsible: true,
    items: [{ to: "/configuracoes", label: "Configurações", icon: Settings, roles: LEADERSHIP }],
  },
];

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
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data, isLoading, refetch } = useQuery(workspaceQuery);
  const { data: access } = useQuery(myAccessQuery);
  const { data: products, isLoading: productsLoading } = useQuery(myProductsQuery);
  const hasOtherSystems = products ? availableProducts(products).length > 1 : false;

  if (isLoading || (!data?.organization && productsLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Carregando…</div>
    );
  }

  if (!data?.organization) {
    // Quem só tem acesso ao FlowClean (ex.: higienizador) não cria workspace do LeadFlow.
    if (products?.flowclean && !products.leadflow) return <Navigate to="/sistemas" replace />;
    return <OnboardingCard onDone={() => refetch()} />;
  }

  const role = (data.role ?? "viewer") as Role;
  const isActive = (to: string) => pathname === to || pathname.startsWith(to + "/");
  const canAccess = (module: ModuleKey | null) =>
    !module || !access ? true : Boolean(access.full || access.modules.includes(module));

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearStoredSession();
    await navigate({ to: "/auth", replace: true });
  };

  const org = data.organization as unknown as {
    workspace_type?: string | null;
    is_veazzy_client?: boolean | null;
    segment?: string | null;
    onboarding_completed_at?: string | null;
  };
  const workspaceType = normalizeWorkspaceType(org.workspace_type);
  const groupsForType = workspaceType === "business" ? BUSINESS_GROUPS : GROUPS;

  // Only the people allowed to configure the workspace (owner/admin) see the
  // Business setup screen; other team members go straight to the app.
  const workspaceRole = (data as { workspaceRole?: string | null }).workspaceRole ?? null;
  const canConfigureWorkspace = workspaceRole === "owner" || workspaceRole === "admin";
  if (workspaceType === "business" && !org.onboarding_completed_at && canConfigureWorkspace) {
    return <BusinessOnboarding onDone={() => refetch()} />;
  }

  const visibleGroups = groupsForType.map((g) => ({
    ...g,
    items: g.items.filter(
      (i) => (!i.roles || i.roles.includes(role)) && canAccess(i.module ?? moduleForPath(i.to)),
    ),
  })).filter((g) => g.items.length > 0);

  const currentModule = moduleForPath(pathname);


  const renderItem = (item: NavItem) => {
    const active = isActive(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        title={collapsed ? item.label : undefined}
        onClick={() => setMobileOpen(false)}
        className={cn(
          "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
          collapsed && "justify-center px-2",
          active
            ? "bg-primary/8 font-medium text-foreground"
            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
        )}
      >
        <item.icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
        {!collapsed && <span className="truncate">{item.label}</span>}

      </Link>
    );
  };

  const sidebar = (
    <aside
      className={cn(
        "flex h-screen flex-col border-r border-sidebar-border bg-sidebar transition-all",
        collapsed ? "w-[76px]" : "w-[288px] max-w-[85vw]",
      )}
    >
      <div className={cn("flex h-16 items-center px-4", collapsed ? "justify-center" : "gap-3")}>
        {collapsed ? (
          <img src="/leadflow-icon.png" alt="LeadFlow" className="h-8 w-8 shrink-0 object-contain" />
        ) : (
          <>
            <img src="/leadflow-icon.png" alt="LeadFlow" className="h-8 w-8 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight">{data.organization.name}</p>
              <p className="text-xs text-muted-foreground">Sistema</p>
            </div>
            <button
              className="ml-auto hidden rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent lg:block"
              onClick={() => setCollapsed(true)}
              aria-label="Recolher menu"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {collapsed && (
        <button
          className="mx-auto mb-2 hidden rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent lg:block"
          onClick={() => setCollapsed(false)}
          aria-label="Expandir menu"
        >
          <PanelLeft className="h-4 w-4" />
        </button>
      )}

      <div className={cn("pb-2", collapsed ? "px-2" : "px-3")}>
        <WorkspaceSwitcher
          workspaces={data.workspaces ?? []}
          activeId={data.organization?.id ?? null}
          collapsed={collapsed}
        />
      </div>



      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-2">
        {visibleGroups.map((group) => {
          const groupActive = group.items.some((i) => isActive(i.to));
          const open = !group.collapsible || groupActive || !closedGroups[group.id];
          return (
            <div key={group.id} className="space-y-1">
              {!collapsed &&
                (group.collapsible ? (
                  <button
                    onClick={() => setClosedGroups((s) => ({ ...s, [group.id]: !s[group.id] }))}
                    className="flex w-full items-center px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 hover:text-foreground"
                  >
                    {group.label}
                    <ChevronDown className={cn("ml-auto h-3.5 w-3.5 transition-transform", !open && "-rotate-90")} />
                  </button>
                ) : (
                  <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                    {group.label}
                  </p>
                ))}
              {(collapsed || open) && <div className="space-y-0.5">{group.items.map(renderItem)}</div>}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <Link
          to="/configuracoes"
          onClick={() => setMobileOpen(false)}
          title={collapsed ? "Central de Ajuda" : undefined}
          className={cn(
            "mb-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            collapsed && "justify-center px-2",
          )}
        >
          <CircleHelp className="h-4 w-4 shrink-0" />
          {!collapsed && "Central de Ajuda"}
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-sidebar-accent/60", collapsed && "justify-center")}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                {(data.profile?.full_name ?? data.profile?.email ?? "U").slice(0, 1).toUpperCase()}
              </span>
              {!collapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{data.profile?.full_name ?? data.profile?.email}</p>
                    <p className="truncate text-xs text-muted-foreground">{data.profile?.email}</p>
                  </div>
                  <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuItem onSelect={() => navigate({ to: "/configuracoes" })}>
              <User className="mr-2 h-4 w-4" /> Meu perfil
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate({ to: "/configuracoes" })}>
              <Settings className="mr-2 h-4 w-4" /> Configurações
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate({ to: "/configuracoes" })}>
              <SlidersHorizontal className="mr-2 h-4 w-4" /> Preferências
            </DropdownMenuItem>
            {hasOtherSystems && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate({ to: "/sistemas", search: { escolher: true } })}>
                  <LayoutGrid className="mr-2 h-4 w-4" /> Trocar de sistema
                </DropdownMenuItem>
              </>
            )}
            <InstallAppMenuItem />
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void signOut()}>
              <LogOut className="mr-2 h-4 w-4" /> Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <div className="hidden shrink-0 lg:block">{sidebar}</div>
      <div
        className={cn("fixed inset-0 z-50 flex lg:hidden", !mobileOpen && "pointer-events-none")}
        inert={!mobileOpen}
        aria-hidden={!mobileOpen}
      >
        <div
          className={cn(
            "relative z-10 h-full shadow-xl transition-transform duration-300 ease-out motion-reduce:transition-none",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {sidebar}
        </div>
        <div
          className={cn(
            "flex-1 bg-foreground/40 backdrop-blur-[1px] transition-opacity duration-300 motion-reduce:transition-none",
            mobileOpen ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setMobileOpen(false)}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col h-full overflow-hidden">
        <header className="shrink-0 z-30 flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-background/85 px-4 py-3 backdrop-blur sm:flex-nowrap sm:py-0 lg:px-8">
          <button className="rounded-md p-2 hover:bg-muted lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="ml-auto flex w-full items-center gap-2 sm:w-auto [&_button]:min-w-0 [&>div]:w-full sm:[&>div]:w-auto">
            {actions}
          </div>
        </header>
        <TrialBanner />
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:py-6 lg:px-8">
          <TrialGate>
            <div key={pathname} className="ui-page-enter">
              {currentModule ? <AccessGuard module={currentModule}>{children}</AccessGuard> : children}
            </div>
          </TrialGate>
        </main>

      </div>
    </div>
  );
}
