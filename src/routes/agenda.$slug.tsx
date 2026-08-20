import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarCheck, CheckCircle2, Clock, Loader2, MapPin } from "lucide-react";
import { createBooking, getBookingPage } from "@/lib/booking.functions";
import { BookingWidget } from "@/components/booking-widget";
import { Button } from "@/components/ui/button";
import { useMetaPixel } from "@/hooks/use-pixel";
import { collectTracking } from "@/lib/tracking";

export const Route = createFileRoute("/agenda/$slug")({
  head: () => ({
    meta: [
      { title: "Agende sua reunião — LeadFlow" },
      { name: "description", content: "Escolha o melhor horário disponível e confirme sua reunião em poucos segundos." },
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
  const fetchPage = useServerFn(getBookingPage);
  const book = useServerFn(createBooking);

  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ startsAt: string; manageToken: string; timezone: string } | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ["booking-page", slug], queryFn: () => fetchPage({ data: { slug } }) });
  useMetaPixel(data?.metaPixelId ?? undefined);

  const confirm = ({ startsAt, contact, notes }: { startsAt: string; contact: { name: string; whatsapp: string; email: string; company: string }; notes: string }) => {
    setSaving(true);
    const tracking = typeof window === "undefined" ? {} : { ...collectTracking(), landing_page: window.location.href };
    book({ data: { slug, startsAt, contact, notes, tracking } })
      .then((res) => {
        setDone({ startsAt: res.startsAt, manageToken: res.manageToken, timezone: res.calendar.timezone });
      })
      .catch((error: Error) => toast.error(error.message))
      .finally(() => setSaving(false));
  };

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
          <h1 className="text-xl font-semibold">Agenda indisponível</h1>
          <p className="mt-2 text-sm text-muted-foreground">Este link de agendamento não está ativo.</p>
        </div>
      </main>
    );
  }

  if (done) {
    const when = new Date(done.startsAt).toLocaleString("pt-BR", {
      weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit", timeZone: done.timezone,
    });
    return (
      <main className="grid min-h-screen place-items-center bg-muted/30 px-6 py-12">
        <div className="w-full max-w-lg rounded-3xl border border-border/70 bg-card p-8 text-center shadow-sm">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold">Reunião confirmada!</h1>
          <p className="mt-2 text-sm capitalize text-muted-foreground">{when}</p>
          <p className="mt-1 text-xs text-muted-foreground">{data.calendar.duration} minutos · {done.timezone}</p>
          <div className="mt-6 rounded-2xl bg-muted/50 p-4 text-left text-sm">
            <p className="font-medium">Precisa remarcar ou cancelar?</p>
            <p className="mt-1 text-muted-foreground">Guarde este link pessoal — ele também segue no seu WhatsApp/e-mail.</p>
            <Button asChild variant="outline" className="mt-3 w-full rounded-xl">
              <Link to="/reuniao/$token" params={{ token: done.manageToken }}>Gerenciar minha reunião</Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-10 sm:px-6 lg:py-16">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="space-y-3 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <CalendarCheck className="h-3.5 w-3.5" /> {data.organization || "Agendamento"}
          </span>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{data.calendar.name}</h1>
          {data.calendar.subtitle ? <p className="text-base text-muted-foreground">{data.calendar.subtitle}</p> : null}
          {data.calendar.description ? (
            <p className="mx-auto max-w-2xl text-sm text-muted-foreground">{data.calendar.description}</p>
          ) : null}
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {data.calendar.duration} minutos</span>
            <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {data.calendar.timezone}</span>
          </div>
        </header>

        <BookingWidget
          slug={slug}
          timezone={data.calendar.timezone}
          duration={data.calendar.duration}
          submitting={saving}
          onConfirm={confirm}
        />
      </div>
    </main>
  );
}
