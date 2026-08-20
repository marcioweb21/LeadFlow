import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarClock, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { cancelByToken, getManagedAppointment, rescheduleByToken } from "@/lib/booking.functions";
import { BookingWidget } from "@/components/booking-widget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/reuniao/$token")({
  head: () => ({
    meta: [
      { title: "Sua reunião — LeadFlow" },
      { name: "description", content: "Confira, remarque ou cancele a sua reunião agendada em poucos cliques." },
      { property: "og:title", content: "Sua reunião" },
      { property: "og:description", content: "Confira, remarque ou cancele a sua reunião agendada." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ManageAppointmentPage,
});

function ManageAppointmentPage() {
  const { token } = Route.useParams();
  const fetchAppointment = useServerFn(getManagedAppointment);
  const reschedule = useServerFn(rescheduleByToken);
  const cancel = useServerFn(cancelByToken);

  const [mode, setMode] = useState<"view" | "reschedule">("view");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["managed-appointment", token],
    queryFn: () => fetchAppointment({ data: { token } }),
  });

  if (isLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-muted/30">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center bg-muted/30 px-6 text-center">
        <div>
          <h1 className="text-xl font-semibold">Link inválido</h1>
          <p className="mt-2 text-sm text-muted-foreground">Não encontramos uma reunião para este link.</p>
        </div>
      </main>
    );
  }

  const tz = data.appointment.timezone ?? data.calendar?.timezone ?? "America/Sao_Paulo";
  const when = new Date(data.appointment.startsAt).toLocaleString("pt-BR", {
    weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz,
  });
  const cancelled = data.appointment.status === "cancelled";

  const doReschedule = ({ startsAt }: { startsAt: string }) => {
    setBusy(true);
    reschedule({ data: { token, startsAt, reason: reason || undefined } })
      .then(() => {
        toast.success("Reunião remarcada com sucesso!");
        setMode("view");
        void refetch();
      })
      .catch((error: Error) => toast.error(error.message))
      .finally(() => setBusy(false));
  };

  const doCancel = () => {
    setBusy(true);
    cancel({ data: { token, reason: reason || undefined } })
      .then(() => {
        toast.success("Reunião cancelada.");
        void refetch();
      })
      .catch((error: Error) => toast.error(error.message))
      .finally(() => setBusy(false));
  };

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-10 sm:px-6 lg:py-16">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="rounded-3xl border border-border/70 bg-card p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${cancelled ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
                {cancelled ? <XCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {cancelled ? "Reunião cancelada" : "Reunião confirmada"}
              </span>
              <h1 className="text-2xl font-semibold tracking-tight">{data.calendar?.name ?? "Sua reunião"}</h1>
              <p className="text-sm capitalize text-muted-foreground">{when}</p>
              <p className="text-xs text-muted-foreground">
                {data.calendar?.duration ?? 30} minutos · {tz}
                {data.leadName ? ` · ${data.leadName}` : ""}
              </p>
            </div>
            {!cancelled ? (
              <div className="flex flex-wrap gap-2">
                <Button variant={mode === "reschedule" ? "secondary" : "outline"} className="rounded-xl" onClick={() => setMode(mode === "reschedule" ? "view" : "reschedule")}>
                  <CalendarClock className="mr-2 h-4 w-4" /> Remarcar
                </Button>
                <Button variant="ghost" className="rounded-xl text-destructive hover:text-destructive" onClick={doCancel} disabled={busy}>
                  Cancelar reunião
                </Button>
              </div>
            ) : null}
          </div>
          {!cancelled ? (
            <div className="mt-5 max-w-md">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo (opcional)" className="rounded-xl" />
            </div>
          ) : null}
        </header>

        {mode === "reschedule" && !cancelled && data.calendar ? (
          <BookingWidget
            slug={data.calendar.slug}
            timezone={tz}
            duration={data.calendar.duration}
            hideContactFields
            contact={{ name: data.leadName ?? "Lead" }}
            submitting={busy}
            confirmLabel="Confirmar novo horário"
            onConfirm={doReschedule}
          />
        ) : null}
      </div>
    </main>
  );
}
