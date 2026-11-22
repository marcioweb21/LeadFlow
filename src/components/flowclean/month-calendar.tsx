import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { STATUS_META, type ServiceStatus } from "@/lib/flowclean/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CalendarService = {
  id: string;
  scheduled_start: string;
  service_type_name: string;
  effective_status: ServiceStatus;
  customer: { name: string } | null;
};

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function monthRange(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());
  const gridEnd = new Date(gridStart);
  gridEnd.setDate(gridStart.getDate() + 42);
  return { gridStart, gridEnd };
}

/** Calendário mensal com os serviços em cada dia (cor do status). */
export function MonthCalendar({
  month,
  onMonthChange,
  services,
  onDayClick,
}: {
  month: Date;
  onMonthChange: (d: Date) => void;
  services: CalendarService[];
  onDayClick?: (day: Date) => void;
}) {
  const { gridStart } = monthRange(month);
  const days = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => {
        const d = new Date(gridStart);
        d.setDate(gridStart.getDate() + i);
        return d;
      }),
    [gridStart.getTime()],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarService[]>();
    for (const s of services) {
      const d = new Date(s.scheduled_start);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    for (const list of map.values())
      list.sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
    return map;
  }, [services]);

  const today = new Date();
  const label = month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div className="card-soft overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h3 className="text-sm font-semibold capitalize">{label}</h3>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => onMonthChange(new Date())}>
            Hoje
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Mês anterior"
            onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Próximo mês"
            onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-[11px] font-medium uppercase text-muted-foreground">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-2">
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const list = byDay.get(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`) ?? [];
          const inMonth = d.getMonth() === month.getMonth();
          const isToday = d.toDateString() === today.toDateString();
          return (
            <div
              key={i}
              className={cn(
                "min-h-[76px] border-b border-r border-border p-1 sm:min-h-[108px] sm:p-1.5",
                (i + 1) % 7 === 0 && "border-r-0",
                !inMonth && "bg-muted/30",
              )}
            >
              <button
                type="button"
                onClick={() => onDayClick?.(d)}
                className={cn(
                  "mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs",
                  isToday
                    ? "bg-primary font-semibold text-primary-foreground"
                    : inMonth
                      ? "text-foreground hover:bg-muted"
                      : "text-muted-foreground",
                )}
              >
                {d.getDate()}
              </button>
              {/* Celular: pontos; telas maiores: itens */}
              <div className="flex flex-wrap gap-0.5 sm:hidden">
                {list.slice(0, 6).map((s) => (
                  <span
                    key={s.id}
                    className={cn("h-1.5 w-1.5 rounded-full", STATUS_META[s.effective_status].dot)}
                  />
                ))}
              </div>
              <div className="hidden space-y-0.5 sm:block">
                {list.slice(0, 3).map((s) => (
                  <Link
                    key={s.id}
                    to="/flowclean/servicos/$serviceId"
                    params={{ serviceId: s.id }}
                    className="flex items-center gap-1 truncate rounded px-1 py-0.5 text-[11px] hover:bg-muted"
                    title={`${s.service_type_name} · ${s.customer?.name ?? ""}`}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        STATUS_META[s.effective_status].dot,
                      )}
                    />
                    <span className="tabular-nums text-muted-foreground">
                      {new Date(s.scheduled_start).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="truncate">{s.customer?.name ?? s.service_type_name}</span>
                  </Link>
                ))}
                {list.length > 3 && (
                  <button
                    type="button"
                    onClick={() => onDayClick?.(d)}
                    className="px-1 text-[11px] font-medium text-primary"
                  >
                    +{list.length - 3} mais
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
