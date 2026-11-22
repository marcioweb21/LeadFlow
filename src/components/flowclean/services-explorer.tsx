import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ClipboardList, List, Search, X } from "lucide-react";
import { fcListCleaners, fcListServices, fcListServiceTypes } from "@/lib/flowclean.functions";
import { ALL_STATUSES, STATUS_META, formatDate, type ServiceStatus } from "@/lib/flowclean/shared";
import { EmptyBox, ErrorBlock, LoadingBlock, sameLocalDay } from "@/components/flowclean/ui";
import { ServiceCard } from "@/components/flowclean/service-card";
import { MonthCalendar, monthRange } from "@/components/flowclean/month-calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type View = "list" | "calendar";
type Period = "upcoming" | "today" | "week" | "past" | "all";

const PERIODS: { key: Period; label: string }[] = [
  { key: "upcoming", label: "Próximos e pendentes" },
  { key: "today", label: "Hoje" },
  { key: "week", label: "Próximos 7 dias" },
  { key: "past", label: "Anteriores" },
  { key: "all", label: "Todos" },
];

function periodRange(p: Period): { from?: string; to?: string } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (p === "today") {
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { from: start.toISOString(), to: end.toISOString() };
  }
  if (p === "week") {
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { from: start.toISOString(), to: end.toISOString() };
  }
  if (p === "past") return { to: start.toISOString() };
  return {};
}

/** Lista + calendário de serviços com filtros reais (status, profissional, tipo, período, busca). */
export function ServicesExplorer({
  initialView = "list",
  initialCleanerId,
  initialStatus,
  lockView,
}: {
  initialView?: View;
  initialCleanerId?: string | undefined;
  initialStatus?: ServiceStatus | undefined;
  lockView?: boolean;
}) {
  const [view, setView] = useState<View>(initialView);
  const [period, setPeriod] = useState<Period>("upcoming");
  const [status, setStatus] = useState<ServiceStatus | "all">(initialStatus ?? "all");
  const [cleanerId, setCleanerId] = useState<string>(initialCleanerId ?? "all");
  const [typeId, setTypeId] = useState("all");
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const cleaners = useQuery({
    queryKey: ["fc", "cleaners", "all"],
    queryFn: () => fcListCleaners({ data: { includeInactive: true } }),
  });
  const types = useQuery({
    queryKey: ["fc", "service-types", "all"],
    queryFn: () => fcListServiceTypes({ data: { includeInactive: true } }),
  });

  const range = useMemo(() => {
    if (view === "calendar") {
      const { gridStart, gridEnd } = monthRange(month);
      return { from: gridStart.toISOString(), to: gridEnd.toISOString() };
    }
    return periodRange(period);
  }, [view, period, month]);

  const filters = {
    ...range,
    ...(status !== "all" ? { status } : {}),
    ...(cleanerId !== "all" ? { cleanerId } : {}),
    ...(typeId !== "all" ? { serviceTypeId: typeId } : {}),
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["fc", "services", filters],
    queryFn: () => fcListServices({ data: filters }),
  });

  const services = useMemo(() => {
    let list = data ?? [];
    if (view === "list" && period === "upcoming") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      list = list.filter(
        (s) =>
          s.effective_status === "overdue" ||
          (s.status !== "finished" && new Date(s.scheduled_end) >= start) ||
          new Date(s.scheduled_start) >= start,
      );
    }
    if (view === "list" && period === "past") list = [...list].reverse();
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          (s.customer?.name ?? "").toLowerCase().includes(q) ||
          s.address.toLowerCase().includes(q) ||
          s.service_type_name.toLowerCase().includes(q),
      );
    }
    return list;
  }, [data, view, period, search]);

  const dayList = selectedDay
    ? services.filter((s) => sameLocalDay(s.scheduled_start, selectedDay))
    : [];
  const hasFilters = status !== "all" || cleanerId !== "all" || typeId !== "all" || search;

  // Agrupa a lista por dia.
  const groups = useMemo(() => {
    const map = new Map<string, typeof services>();
    for (const s of services) {
      const key = new Date(s.scheduled_start).toDateString();
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return Array.from(map.entries());
  }, [services]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        {!lockView && (
          <div className="inline-flex w-fit rounded-lg border border-border p-0.5">
            {(["list", "calendar"] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm",
                  view === v
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {v === "list" ? <List className="h-4 w-4" /> : <CalendarDays className="h-4 w-4" />}
                {v === "list" ? "Lista" : "Calendário"}
              </button>
            ))}
          </div>
        )}
        {view === "list" && (
          <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <SelectTrigger className="w-full lg:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((p) => (
                <SelectItem key={p.key} value={p.key}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <SelectTrigger className="w-full lg:w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {ALL_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_META[s].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={cleanerId} onValueChange={setCleanerId}>
          <SelectTrigger className="w-full lg:w-48">
            <SelectValue placeholder="Higienizador" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os profissionais</SelectItem>
            {(cleaners.data ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.full_name}
                {c.status === "inactive" ? " (inativo)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={typeId} onValueChange={setTypeId}>
          <SelectTrigger className="w-full lg:w-40">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            {(types.data ?? []).map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative w-full lg:w-56">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cliente, endereço…"
            className="pl-9"
          />
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatus("all");
              setCleanerId("all");
              setTypeId("all");
              setSearch("");
            }}
          >
            <X className="mr-1 h-4 w-4" /> Limpar filtros
          </Button>
        )}
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : error ? (
        <ErrorBlock error={error} onRetry={() => void refetch()} />
      ) : view === "calendar" ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
          <MonthCalendar
            month={month}
            onMonthChange={setMonth}
            services={services}
            onDayClick={setSelectedDay}
          />
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold">
              {selectedDay
                ? formatDate(selectedDay.toISOString(), {
                    weekday: "long",
                    day: "2-digit",
                    month: "long",
                  })
                : "Selecione um dia"}
            </h3>
            {selectedDay && dayList.length === 0 && (
              <EmptyBox icon={CalendarDays} title="Nenhum serviço neste dia" />
            )}
            {dayList.map((s) => (
              <ServiceCard key={s.id} service={s} to="/flowclean/servicos/$serviceId" />
            ))}
          </div>
        </div>
      ) : services.length === 0 ? (
        <EmptyBox
          icon={ClipboardList}
          title={hasFilters ? "Nenhum serviço com esses filtros" : "Nenhum serviço neste período"}
          text="Use o botão “Novo serviço” para agendar um atendimento."
        />
      ) : (
        <div className="space-y-5">
          {groups.map(([day, list]) => (
            <div key={day} className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {formatDate(list[0]!.scheduled_start, {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                })}
              </h3>
              <div className="grid gap-2.5 lg:grid-cols-2">
                {list.map((s) => (
                  <ServiceCard key={s.id} service={s} to="/flowclean/servicos/$serviceId" />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
