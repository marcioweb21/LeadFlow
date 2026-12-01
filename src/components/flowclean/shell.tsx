import { useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  UsersRound,
  Wallet,
  ChevronsUpDown,
  Lock,
} from "lucide-react";
import { clearStoredSession } from "@/lib/auth-session";
import { fcSessionQuery, myProductsQuery } from "@/lib/flowclean/queries";
import { availableProducts } from "@/lib/platform-products";
import { FC_ROLE_LABEL, type FcRole } from "@/lib/flowclean/shared";
import { FlowCleanWordmark } from "@/components/flowclean/brand";
import { FcThemeToggle } from "@/components/flowclean/theme";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { InstallAppMenuItem } from "@/components/install-app";
import { FcOrgSwitcher } from "@/components/flowclean/org-switcher";

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: FcRole[];
  exact?: boolean;
};

const NAV: NavItem[] = [
  {
    to: "/flowclean",
    label: "Dashboard",
    icon: LayoutDashboard,
    roles: ["admin", "manager"],
    exact: true,
  },
  { to: "/flowclean/clientes", label: "Clientes", icon: UsersRound, roles: ["admin", "manager"] },
  {
    to: "/flowclean/servicos",
    label: "Serviços agendados",
    icon: ClipboardList,
    roles: ["admin", "manager"],
  },
  {
    to: "/flowclean/higienizadores",
    label: "Higienizadores",
    icon: Sparkles,
    roles: ["admin", "manager"],
  },
  {
    to: "/flowclean/calendario",
    label: "Calendário",
    icon: CalendarDays,
    roles: ["admin", "manager"],
  },
  { to: "/flowclean/financeiro", label: "Financeiro", icon: Wallet, roles: ["admin"] },
  { to: "/flowclean/configuracoes", label: "Configurações", icon: Settings, roles: ["admin"] },
];

export function useFcSignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearStoredSession();
    await navigate({ to: "/flowclean/entrar", replace: true });
  };
}

/** Layout do painel de gestão do FlowClean (administrador e gestor). */
export function FcShell({
  title,
  subtitle,
  actions,
  allow,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  actions?: React.ReactNode;
  /** Papéis que podem ver a página (o servidor valida de novo em cada chamada). */
  allow?: FcRole[];
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const signOut = useFcSignOut();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: session } = useQuery(fcSessionQuery);
  const { data: products } = useQuery(myProductsQuery);
  const role = (session?.role ?? "manager") as FcRole;
  const hasOtherSystems = products ? availableProducts(products).length > 1 : false;

  const items = NAV.filter((i) => i.roles.includes(role));
  const isActive = (item: NavItem) =>
    item.exact
      ? pathname === item.to || pathname === `${item.to}/`
      : pathname === item.to || pathname.startsWith(`${item.to}/`);

  const sidebar = (
    <aside className="flex h-screen w-[264px] max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex h-16 items-center px-4">
        <FlowCleanWordmark subtitle={session?.companyName ?? "Higienização profissional"} />
      </div>
      <div className="px-3 empty:hidden">
        <FcOrgSwitcher />
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {items.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-primary/10 font-medium text-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
              )}
            >
              <item.icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0",
                  active ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                )}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-sidebar-accent/60">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                {(session?.userName ?? "U").slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{session?.userName}</p>
                <p className="truncate text-xs text-muted-foreground">{FC_ROLE_LABEL[role]}</p>
              </div>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
              {session?.userEmail}
            </DropdownMenuLabel>
            {hasOtherSystems && (
              <DropdownMenuItem
                onSelect={() => navigate({ to: "/sistemas", search: { escolher: true } })}
              >
                <LayoutGrid className="mr-2 h-4 w-4" /> Trocar de sistema
              </DropdownMenuItem>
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
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex min-h-16 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-background/85 px-4 py-3 backdrop-blur sm:flex-nowrap sm:py-0 lg:px-8">
          <button
            className="rounded-md p-2 hover:bg-muted lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {actions}
            <FcThemeToggle />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:py-6 lg:px-8">
          {session && allow && !allow.includes(role) ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Lock className="h-5 w-5" />
              </span>
              <h2 className="text-lg font-semibold">Área restrita</h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                Somente administradores do FlowClean acessam esta área.
              </p>
            </div>
          ) : (
            <div key={pathname} className="ui-page-enter">
              {children}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
