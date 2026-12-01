import { useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Home,
  LogOut,
  Navigation,
  PlayCircle,
  BellRing,
  RefreshCw,
  User,
} from "lucide-react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { fcCleanerHome, fcSavePushSubscription } from "@/lib/flowclean.functions";
import { usePushNotifications } from "@/lib/notifications/use-push";
import { fcSessionQuery } from "@/lib/flowclean/queries";
import { formatDate, formatTimeRange } from "@/lib/flowclean/shared";
import { FlowCleanWordmark } from "@/components/flowclean/brand";
import { useFcSignOut } from "@/components/flowclean/shell";
import {
  EmptyBox,
  ErrorBlock,
  LoadingBlock,
  PersonAvatar,
  StatusBadge,
  mapsUrl,
  sameLocalDay,
} from "@/components/flowclean/ui";
import { ServiceCard } from "@/components/flowclean/service-card";
import { FcThemeToggle } from "@/components/flowclean/theme";
import { FcOrgSwitcher } from "@/components/flowclean/org-switcher";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TABS = ["inicio", "agenda", "finalizados", "perfil"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/flowclean/app/")({
  validateSearch: (search) => z.object({ aba: z.enum(TABS).optional() }).parse(search),
  head: () => ({ meta: [{ title: "FlowClean — Meus serviços" }] }),
  component: CleanerHome,
});

/** Área do higienizador: simples, mobile-first, focada no que fazer agora. */
function CleanerHome() {
  const { aba = "inicio" } = Route.useSearch();
  const navigate = useNavigate();
  const signOut = useFcSignOut();
  const { data: session } = useQuery(fcSessionQuery);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["fc", "cleaner-home"],
    queryFn: () => fcCleanerHome(),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const groups = useMemo(() => {
    const services = data?.services ?? [];
    const today = new Date();
    const todayList = services.filter((s) => sameLocalDay(s.scheduled_start, today));
    return {
      today: todayList,
      todayDone: todayList.filter((s) => s.effective_status === "finished").length,
      inProgress: services.filter((s) => s.status === "in_progress"),
      pending: services.filter((s) => s.status !== "finished"),
      finished: services.filter((s) => s.status === "finished").reverse(),
    };
  }, [data]);

  const setTab = (t: Tab) =>
    void navigate({
      to: "/flowclean/app",
      search: t === "inicio" ? {} : { aba: t },
      replace: true,
    });
  // Só o nome do cadastro do higienizador. Antes de carregar não mostramos nome
  // nenhum (o nome da conta de login pode ser outro e piscava na tela).
  const firstName = data?.cleaner.full_name.trim().split(" ")[0] ?? "";

  return (
    <div className="min-h-screen bg-muted/30 pb-24">
      {/* Cabeçalho */}
      <header className="rounded-b-[28px] bg-gradient-to-br from-blue-600 via-blue-600 to-indigo-700 px-4 pb-16 pt-5 text-white shadow-sm">
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <FlowCleanWordmark light subtitle={session?.companyName} />
          <div className="flex items-center gap-1">
            <FcThemeToggle onDark />
            <button
              onClick={() => void refetch()}
              className="rounded-full p-2 text-white/90 hover:bg-white/15"
              aria-label="Atualizar"
            >
              <RefreshCw className={cn("h-5 w-5", isFetching && "animate-spin")} />
            </button>
          </div>
        </div>
        <div className="mx-auto mt-3 flex max-w-xl empty:hidden">
          <FcOrgSwitcher variant="light" />
        </div>
        <div className="mx-auto mt-6 flex max-w-xl items-center gap-4">
          <div className="relative">
            <PersonAvatar
              name={data?.cleaner.full_name ?? "…"}
              url={data?.cleaner.photo_url ?? null}
              className="h-16 w-16 text-lg ring-4 ring-white/80"
            />
            <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-400 ring-2 ring-white" />
          </div>
          <div className="min-w-0">
            {data ? (
              <p className="truncate text-2xl font-bold">Olá, {firstName || "profissional"}!</p>
            ) : (
              <div
                className="h-8 w-44 animate-pulse rounded-md bg-white/25"
                aria-label="Carregando"
              />
            )}
            <p className="text-sm text-white/85">Seu painel de serviços do dia</p>
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-10 max-w-xl space-y-5 px-4">
        {isLoading ? (
          <div className="card-soft">
            <LoadingBlock />
          </div>
        ) : error || !data ? (
          <ErrorBlock error={error} onRetry={() => void refetch()} />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              <MiniStat
                icon={CalendarDays}
                value={groups.today.length}
                label="Serviços hoje"
                tone="bg-sky-100 text-sky-700"
              />
              <MiniStat
                icon={CheckCircle2}
                value={groups.todayDone}
                label="Concluídos"
                tone="bg-emerald-100 text-emerald-700"
              />
              <MiniStat
                icon={PlayCircle}
                value={groups.inProgress.length}
                label="Em andamento"
                tone="bg-amber-100 text-amber-700"
              />
            </div>

            {aba === "inicio" && (
              <>
                <PushPrompt />
                {groups.inProgress.length > 0 && (
                  <Section title="Em andamento" icon={PlayCircle}>
                    {groups.inProgress.map((s) => (
                      <ServiceCard
                        key={s.id}
                        service={s}
                        to="/flowclean/app/servico/$serviceId"
                        showCleaner={false}
                      />
                    ))}
                  </Section>
                )}

                {data.next && (
                  <Section title="Próximo serviço" icon={Navigation}>
                    <div className="card-soft overflow-hidden border-primary/30 p-0">
                      <div className="space-y-1 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-lg font-semibold">{data.next.service_type_name}</p>
                          <StatusBadge status={data.next.effective_status} />
                        </div>
                        <p className="text-sm text-muted-foreground">{data.next.customer?.name}</p>
                        <p className="text-sm font-medium">
                          {formatDate(data.next.scheduled_start, {
                            weekday: "short",
                            day: "2-digit",
                            month: "short",
                          })}{" "}
                          · {formatTimeRange(data.next.scheduled_start, data.next.scheduled_end)}
                        </p>
                        <p className="text-sm text-muted-foreground">{data.next.address}</p>
                        {data.next.internal_notes && (
                          <p className="mt-2 line-clamp-3 whitespace-pre-wrap rounded-md border border-amber-500/40 bg-amber-500/5 px-2.5 py-1.5 text-sm">
                            {data.next.internal_notes}
                          </p>
                        )}
                      </div>
                      <div className="grid grid-cols-2 border-t border-border">
                        <a
                          href={mapsUrl(data.next.address, data.next.maps_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-center gap-1.5 py-3 text-sm font-medium text-primary hover:bg-muted/50"
                        >
                          <Navigation className="h-4 w-4" /> Abrir rota
                        </a>
                        <Link
                          to="/flowclean/app/servico/$serviceId"
                          params={{ serviceId: data.next.id }}
                          className="flex items-center justify-center gap-1.5 border-l border-border bg-primary py-3 text-sm font-semibold text-primary-foreground"
                        >
                          Ver detalhes
                        </Link>
                      </div>
                    </div>
                  </Section>
                )}

                <Section title="Meus serviços de hoje" icon={CalendarDays}>
                  {groups.today.length === 0 ? (
                    <EmptyBox
                      icon={CalendarDays}
                      title="Nenhum serviço para hoje"
                      text="Confira a aba Agenda para os próximos dias."
                    />
                  ) : (
                    groups.today.map((s) => (
                      <ServiceCard
                        key={s.id}
                        service={s}
                        to="/flowclean/app/servico/$serviceId"
                        showCleaner={false}
                      />
                    ))
                  )}
                </Section>
              </>
            )}

            {aba === "agenda" && (
              <Section title="Serviços pendentes" icon={ClipboardList}>
                {groups.pending.length === 0 ? (
                  <EmptyBox icon={ClipboardList} title="Nenhum serviço pendente" />
                ) : (
                  groups.pending.map((s) => (
                    <ServiceCard
                      key={s.id}
                      service={s}
                      to="/flowclean/app/servico/$serviceId"
                      showCleaner={false}
                      showDate
                    />
                  ))
                )}
              </Section>
            )}

            {aba === "finalizados" && (
              <Section title="Serviços finalizados" icon={CheckCircle2}>
                {groups.finished.length === 0 ? (
                  <EmptyBox icon={CheckCircle2} title="Nenhum serviço finalizado ainda" />
                ) : (
                  groups.finished.map((s) => (
                    <ServiceCard
                      key={s.id}
                      service={s}
                      to="/flowclean/app/servico/$serviceId"
                      showCleaner={false}
                      showDate
                    />
                  ))
                )}
              </Section>
            )}

            {aba === "perfil" && (
              <div className="card-soft space-y-4 p-5">
                <div className="flex items-center gap-3">
                  <PersonAvatar
                    name={data.cleaner.full_name}
                    url={data.cleaner.photo_url}
                    className="h-14 w-14 text-base"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{data.cleaner.full_name}</p>
                    <p className="truncate text-sm text-muted-foreground">{session?.userEmail}</p>
                    <p className="text-xs text-muted-foreground">
                      Higienizador · {session?.companyName}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-lg bg-muted/60 p-3">
                    <p className="text-xl font-semibold">{groups.finished.length}</p>
                    <p className="text-xs text-muted-foreground">Finalizados</p>
                  </div>
                  <div className="rounded-lg bg-muted/60 p-3">
                    <p className="text-xl font-semibold">{groups.pending.length}</p>
                    <p className="text-xs text-muted-foreground">Pendentes</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Para alterar seus dados, fale com o administrador da empresa.
                </p>
                <Button variant="outline" className="w-full" onClick={() => void signOut()}>
                  <LogOut className="mr-1.5 h-4 w-4" /> Sair
                </Button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Navegação inferior */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {(
            [
              { key: "inicio", label: "Início", icon: Home },
              { key: "agenda", label: "Agenda", icon: CalendarDays },
              { key: "finalizados", label: "Finalizados", icon: CheckCircle2 },
              { key: "perfil", label: "Perfil", icon: User },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "relative flex flex-col items-center gap-1 py-2.5 text-xs",
                aba === t.key ? "font-semibold text-primary" : "text-muted-foreground",
              )}
            >
              <t.icon className="h-5 w-5" />
              {t.label}
              {aba === t.key && (
                <span className="absolute bottom-0 h-0.5 w-10 rounded-full bg-primary" />
              )}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  value,
  label,
  tone,
}: {
  icon: typeof Home;
  value: number;
  label: string;
  tone: string;
}) {
  return (
    <div className="card-soft flex flex-col items-start gap-2 p-3">
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full dark:bg-white/10 dark:text-white",
          tone,
        )}
      >
        <Icon className="h-4.5 w-4.5" />
      </span>
      <div>
        <p className="text-2xl font-bold leading-none tabular-nums">{value}</p>
        <p className="mt-1 text-[11px] leading-tight text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Home;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Icon className="h-4.5 w-4.5 text-primary" /> {title}
      </h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

/** Convite para ativar os avisos de serviço (Web Push) neste aparelho. */
function PushPrompt() {
  const save = useServerFn(fcSavePushSubscription);
  const push = usePushNotifications({ saveSubscription: (d) => save({ data: d }) });

  if (push.subscribed && push.permission === "granted") return null;

  let body: React.ReactNode;
  if (push.needsInstall) {
    body = (
      <p className="text-sm text-muted-foreground">
        No iPhone, para receber avisos, instale o app: toque em Compartilhar e depois em “Adicionar
        à Tela de Início”. Abra o FlowClean por lá e ative os avisos.
      </p>
    );
  } else if (!push.supported) {
    return null;
  } else if (push.permission === "denied") {
    body = (
      <p className="text-sm text-muted-foreground">
        Os avisos estão bloqueados neste navegador. Libere as notificações nas configurações do site
        para receber os lembretes dos seus serviços.
      </p>
    );
  } else {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Receba um aviso quando um serviço for marcado para você e lembretes 1 dia, 2 horas e 30
          minutos antes.
        </p>
        <Button
          size="sm"
          className="mt-3"
          disabled={push.busy}
          onClick={async () => {
            const result = await push.enable();
            if (result.ok) toast.success("Avisos ativados neste aparelho");
            else toast.error(result.reason ?? "Não foi possível ativar os avisos.");
          }}
        >
          <BellRing className="mr-1.5 h-4 w-4" /> Ativar avisos de serviço
        </Button>
      </>
    );
  }

  return (
    <div className="card-soft p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <BellRing className="h-4 w-4 text-primary" /> Avisos dos seus serviços
      </p>
      <div className="mt-1.5">{body}</div>
    </div>
  );
}
