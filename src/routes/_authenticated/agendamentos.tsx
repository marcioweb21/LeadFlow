import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { EmptyState, formatDateTime } from "@/components/ui-bits";
import { listAppointments, setAppointmentStatus, rescheduleMeeting } from "@/lib/scheduling.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/agendamentos")({
  head: () => ({
    meta: [
      { title: "Agendamentos — Operação Comercial" },
      { name: "description", content: "Acompanhe reuniões agendadas, confirme presença, registre no-show e remarque em um clique." },
      { property: "og:title", content: "Agendamentos" },
      { property: "og:description", content: "Confirmações, no-show e remarcações das reuniões comerciais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AppointmentsPage,
});

const STATUS = [
  { key: "scheduled", label: "Agendada", tone: "bg-sky-100 text-sky-700" },
  { key: "confirmed", label: "Confirmada", tone: "bg-emerald-100 text-emerald-700" },
  { key: "completed", label: "Realizada", tone: "bg-primary/10 text-primary" },
  { key: "no_show", label: "No-show", tone: "bg-rose-100 text-rose-700" },
  { key: "cancelled", label: "Cancelada", tone: "bg-muted text-muted-foreground" },
] as const;

function AppointmentsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string>("all");
  const [rescheduling, setRescheduling] = useState<string | null>(null);
  const [newDate, setNewDate] = useState("");

  const fetchAppointments = useServerFn(listAppointments);
  const changeStatus = useServerFn(setAppointmentStatus);
  const reschedule = useServerFn(rescheduleMeeting);

  const { data, isLoading } = useQuery({ queryKey: ["appointments"], queryFn: () => fetchAppointments({ data: {} }) });
  const rows = (data ?? []).filter((a: any) => filter === "all" || a.status === filter);

  const act = (promise: Promise<unknown>, message: string) =>
    promise
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["appointments"] });
        queryClient.invalidateQueries({ queryKey: ["tasks"] });
        queryClient.invalidateQueries({ queryKey: ["pipeline"] });
        toast.success(message);
      })
      .catch((e: Error) => toast.error(e.message));

  return (
    <AppShell title="Agendamentos" subtitle="Reuniões, confirmações e remarcações">
      <div className="mb-4 flex flex-wrap gap-2">
        {[{ key: "all", label: "Todas" }, ...STATUS].map((s) => (
          <button
            key={s.key}
            onClick={() => setFilter(s.key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              filter === s.key ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : rows.length === 0 ? (
        <EmptyState title="Nenhuma reunião" description="Compartilhe o link público da agenda para receber agendamentos." />
      ) : (
        <div className="space-y-3">
          {rows.map((appointment: any) => {
            const meta = STATUS.find((s) => s.key === appointment.status) ?? STATUS[0];
            return (
              <div key={appointment.id} className="card-soft p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{appointment.leads?.name ?? "Lead"}</p>
                    <p className="text-xs text-muted-foreground">
                      {appointment.leads?.company ? `${appointment.leads.company} · ` : ""}
                      {formatDateTime(appointment.starts_at)}
                    </p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", meta.tone)}>{meta.label}</span>
                  <div className="ml-auto flex flex-wrap gap-2">
                    {appointment.status !== "confirmed" && appointment.status !== "completed" && (
                      <Button size="sm" variant="secondary" onClick={() => act(changeStatus({ data: { appointmentId: appointment.id, status: "confirmed" } }), "Reunião confirmada")}>
                        Confirmar
                      </Button>
                    )}
                    <Button size="sm" onClick={() => act(changeStatus({ data: { appointmentId: appointment.id, status: "completed" } }), "Reunião realizada")}>
                      Realizada
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => act(changeStatus({ data: { appointmentId: appointment.id, status: "no_show" } }), "No-show registrado")}>
                      No-show
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRescheduling(rescheduling === appointment.id ? null : appointment.id)}>
                      Remarcar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => act(changeStatus({ data: { appointmentId: appointment.id, status: "cancelled" } }), "Reunião cancelada")}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>

                {rescheduling === appointment.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Input type="datetime-local" className="w-56" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
                    <Button
                      size="sm"
                      disabled={!newDate}
                      onClick={() =>
                        act(
                          reschedule({ data: { appointmentId: appointment.id, startsAt: new Date(newDate).toISOString() } }),
                          "Reunião remarcada",
                        ).then(() => {
                          setRescheduling(null);
                          setNewDate("");
                        })
                      }
                    >
                      Salvar novo horário
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
