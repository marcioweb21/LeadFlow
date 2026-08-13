import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarCheck, Clock } from "lucide-react";
import { getPublicCalendar, bookPublicSlot } from "@/lib/scheduling.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useMetaPixel } from "@/hooks/use-pixel";
import { collectTracking, newEventId, trackPixel } from "@/lib/tracking";

export const Route = createFileRoute("/agenda/$slug")({
  head: () => ({
    meta: [
      { title: "Agende sua reunião — Operação Comercial" },
      { name: "description", content: "Escolha o melhor horário disponível e confirme sua reunião de diagnóstico em poucos segundos." },
      { property: "og:title", content: "Agende sua reunião" },
      { property: "og:description", content: "Escolha um horário disponível e confirme sua reunião." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PublicBookingPage,
});

function PublicBookingPage() {
  const { slug } = Route.useParams();
  const fetchCalendar = useServerFn(getPublicCalendar);
  const book = useServerFn(bookPublicSlot);

  const [slot, setSlot] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", whatsapp: "", email: "", company: "" });
  const [done, setDone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, isLoading, refetch } = useQuery({ queryKey: ["public-calendar", slug], queryFn: () => fetchCalendar({ data: { slug } }) });
  useMetaPixel(data?.metaPixelId);

  const grouped = useMemo(() => {
    const map = new Map<string, { start: string }[]>();
    for (const s of data?.slots ?? []) {
      const day = new Date(s.start).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
      map.set(day, [...(map.get(day) ?? []), s]);
    }
    return [...map.entries()];
  }, [data]);

  const tracking = () => {
    if (typeof window === "undefined") return {};
    return { ...collectTracking(), landing_page: window.location.href };
  };

  const submit = () => {
    if (!slot) return;
    setSaving(true);
    book({ data: { slug, startsAt: slot, contact: form, tracking: tracking() } })
      .then((res) => {
        setDone(res.startsAt);
        // Schedule apenas após o agendamento ser confirmado no banco.
        trackPixel("Schedule", { content_name: data?.calendar?.name ?? "Agenda" }, { eventId: newEventId("schedule") });
      })
      .catch((e: Error) => {
        toast.error(e.message);
        refetch();
      })
      .finally(() => setSaving(false));
  };

  if (isLoading) return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Carregando…</div>;
  if (!data) return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Agenda não encontrada.</div>;

  if (done) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="card-soft max-w-md p-8 text-center">
          <CalendarCheck className="mx-auto h-10 w-10 text-primary" />
          <h1 className="mt-4 text-lg font-semibold">Reunião confirmada!</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {new Date(done).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" })}
          </p>
          <p className="mt-4 text-xs text-muted-foreground">Você receberá lembretes antes do horário combinado.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{data.organization}</p>
          <h1 className="mt-1 text-2xl font-semibold">{data.calendar.name}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" /> {data.calendar.duration} minutos · {data.calendar.timezone}
          </p>
          {data.calendar.description && <p className="mt-2 text-sm text-muted-foreground">{data.calendar.description}</p>}
        </header>

        <section className="card-soft p-5">
          <h2 className="text-sm font-semibold">Escolha um horário</h2>
          {grouped.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Nenhum horário disponível no momento.</p>}
          <div className="mt-4 space-y-4">
            {grouped.map(([day, slots]) => (
              <div key={day}>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{day}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {slots.map((s) => (
                    <button
                      key={s.start}
                      onClick={() => setSlot(s.start)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-sm transition-colors",
                        slot === s.start ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
                      )}
                    >
                      {new Date(s.start).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {slot && (
          <section className="card-soft space-y-3 p-5">
            <h2 className="text-sm font-semibold">Seus dados</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { key: "name", label: "Nome completo" },
                { key: "whatsapp", label: "WhatsApp" },
                { key: "email", label: "E-mail" },
                { key: "company", label: "Empresa" },
              ].map((field) => (
                <div key={field.key} className="space-y-1">
                  <Label className="text-xs text-muted-foreground">{field.label}</Label>
                  <Input
                    value={form[field.key as keyof typeof form]}
                    onChange={(e) => setForm((f) => ({ ...f, [field.key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <Button className="w-full" disabled={form.name.trim().length < 2 || saving} onClick={submit}>
              {saving ? "Confirmando…" : "Confirmar agendamento"}
            </Button>
          </section>
        )}
      </div>
    </main>
  );
}
