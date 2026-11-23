import { Link } from "@tanstack/react-router";
import { Clock, MapPin, User } from "lucide-react";
import {
  STATUS_META,
  formatDate,
  formatTimeRange,
  type ServiceStatus,
} from "@/lib/flowclean/shared";
import { PersonAvatar, StatusBadge } from "@/components/flowclean/ui";
import { cn } from "@/lib/utils";

export type ServiceCardData = {
  id: string;
  service_type_name: string;
  address: string;
  scheduled_start: string;
  scheduled_end: string;
  effective_status: ServiceStatus;
  customer: { name: string } | null;
  cleaner?: { full_name: string; photo_url?: string | null } | null;
  progress?: { done: number; total: number } | undefined;
};

/** Card de serviço com faixa lateral na cor do status (lista, painel e área do higienizador). */
export function ServiceCard({
  service,
  to,
  showDate = false,
  showCleaner = true,
  action,
}: {
  service: ServiceCardData;
  to: "/flowclean/servicos/$serviceId" | "/flowclean/app/servico/$serviceId";
  showDate?: boolean;
  showCleaner?: boolean;
  action?: React.ReactNode;
}) {
  const meta = STATUS_META[service.effective_status];
  const pct =
    service.progress && service.progress.total
      ? Math.round((service.progress.done / service.progress.total) * 100)
      : null;
  return (
    <div
      className={cn(
        "card-soft relative flex gap-3 border-l-4 p-3.5 transition hover:shadow-md sm:p-4",
        meta.bar,
      )}
    >
      <Link
        to={to}
        params={{ serviceId: service.id }}
        className="absolute inset-0 rounded-xl"
        aria-label={`Abrir ${service.service_type_name}`}
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="font-semibold leading-tight">{service.service_type_name}</p>
          <StatusBadge status={service.effective_status} />
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <User className="h-3.5 w-3.5 shrink-0" />{" "}
          <span className="truncate">{service.customer?.name ?? "—"}</span>
        </p>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" />{" "}
          <span className="truncate">{service.address}</span>
        </p>
        <p className="flex items-center gap-1.5 text-sm">
          <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="font-medium">
            {showDate &&
              `${formatDate(service.scheduled_start, { day: "2-digit", month: "short" })} · `}
            {formatTimeRange(service.scheduled_start, service.scheduled_end)}
          </span>
        </p>
        {(pct !== null || (showCleaner && service.cleaner !== undefined)) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1.5">
            {showCleaner && service.cleaner !== undefined && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {service.cleaner ? (
                  <>
                    <PersonAvatar
                      name={service.cleaner.full_name}
                      url={service.cleaner.photo_url ?? null}
                      className="h-5 w-5 text-[10px]"
                    />
                    {service.cleaner.full_name}
                  </>
                ) : (
                  <span className="text-amber-600 dark:text-amber-400">Sem higienizador</span>
                )}
              </span>
            )}
            {pct !== null && (
              <span className="flex min-w-[140px] flex-1 items-center gap-2 text-xs text-muted-foreground">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
                    style={{ width: `${pct}%` }}
                  />
                </span>
                {service.progress!.done}/{service.progress!.total}
              </span>
            )}
          </div>
        )}
      </div>
      {action && <div className="relative z-10 flex shrink-0 items-center">{action}</div>}
    </div>
  );
}
