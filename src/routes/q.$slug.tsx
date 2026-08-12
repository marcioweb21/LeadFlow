import { useMemo, useState } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarCheck, CheckCircle2, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { getPublicQuiz, submitQuiz, bookQuizSlot } from "@/lib/public-quiz.functions";
import { getPublicCalendar } from "@/lib/scheduling.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/q/$slug")({
  loader: async ({ params }) => {
    const data = await getPublicQuiz({ data: { slug: params.slug } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Quiz indisponível" }, { name: "robots", content: "noindex" }] };
    }
    const title = loaderData.quiz.name as string;
    const description = (loaderData.quiz.description as string) ?? "Responda em menos de 2 minutos e receba um diagnóstico personalizado.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center px-4 text-center">
      <div>
        <h1 className="text-xl font-semibold">Quiz não disponível</h1>
        <p className="mt-2 text-sm text-muted-foreground">Este quiz não existe ou não está publicado.</p>
      </div>
    </div>
  ),
  errorComponent: () => (
    <div className="flex min-h-screen items-center justify-center px-4 text-center">
      <p className="text-sm text-muted-foreground">Não foi possível carregar este quiz.</p>
    </div>
  ),
  component: PublicQuizPage,
});

const LETTERS = "ABCDEFGHIJ".split("");

function PublicQuizPage() {
  const data = Route.useLoaderData();
  const submit = useServerFn(submitQuiz);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { label: string; value: unknown }>>({});
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const questions = data.questions as {
    id: string;
    type: string;
    label: string;
    description: string | null;
    placeholder: string | null;
    field_key: string | null;
    required: boolean;
    options: { id: string; label: string; value: string }[];
  }[];

  const totalSteps = questions.length;
  const current = questions[step];
  const isLast = step === questions.length - 1;
  const schedulingCalendar = data.schedulingCalendar;

  const contactFrom = () => {
    const pick = (key: string) => {
      const q = questions.find((x) => x.field_key === key);
      const raw = q ? answers[q.id]?.value : undefined;
      const value = typeof raw === "string" ? raw.trim() : "";
      return value || undefined;
    };
    return {
      name: pick("name") ?? "Lead do quiz",
      whatsapp: pick("whatsapp"),
      email: pick("email"),
      company: pick("company"),
      instagram: pick("instagram"),
    };
  };

  const mutation = useMutation({
    mutationFn: () => {
      const params = new URLSearchParams(window.location.search);
      const tracking: Record<string, string> = { landing_page: window.location.href };
      ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "ttclid"].forEach((k) => {
        const v = params.get(k);
        if (v) tracking[k] = v;
      });
      if (document.referrer) tracking["referrer"] = document.referrer;
      return submit({
        data: {
          quizId: data.quiz.id as string,
          answers: Object.entries(answers).map(([questionId, a]) => ({ questionId, label: a.label, value: a.value })),
          contact: contactFrom(),
          tracking,
        },
      });
    },
    onSuccess: (res) => {
      setSubmissionId(res.submissionId ?? null);
      setSent(true);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setAnswer = (question: (typeof questions)[number], label: string) =>
    setAnswers((a) => ({ ...a, [question.id]: { label: question.label, value: `${label}` } }));

  const thankYou = ((data.quiz.settings ?? {}) as Record<string, any>)["thankYou"] ?? "Obrigado! Em breve entraremos em contato.";

  if (sent && schedulingCalendar && submissionId) {
    return (
      <SchedulingStep
        calendarSlug={schedulingCalendar.slug}
        submissionId={submissionId}
        title={data.schedulingTitle}
        subtitle={data.schedulingSubtitle}
      />
    );
  }

  if (sent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
        <div className="card-soft max-w-md p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h1 className="mt-4 text-lg font-semibold">Respostas enviadas</h1>
          <p className="mt-2 text-sm text-muted-foreground">{thankYou}</p>
        </div>
      </div>
    );
  }

  const canAdvance = () => {
    if (!current) return false;
    return !current.required || Boolean(answers[current.id]);
  };

  const advance = () => {
    if (!canAdvance()) return;
    if (isLast) mutation.mutate();
    else setStep((s) => s + 1);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold">{data.quiz.name as string}</h1>
          {data.quiz.description && <p className="mt-1 text-sm text-muted-foreground">{data.quiz.description as string}</p>}
          <div className="mt-4 h-1.5 rounded-full bg-border">
            <div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / Math.max(totalSteps, 1)) * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Passo {step + 1} de {totalSteps}</p>
        </div>

        <div className="card-soft space-y-5 p-6 sm:p-8">
          {current ? (
            <>
              <div>
                <p className="text-lg font-semibold leading-snug">
                  {current.label}
                  {current.required && <span className="text-destructive"> *</span>}
                </p>
                {current.description && <p className="mt-1 text-sm text-muted-foreground">{current.description}</p>}
              </div>

              {(current.type === "single" || current.type === "multiple") && (
                <div className="space-y-2.5">
                  {current.options.map((o, i) => {
                    const selected = answers[current.id]?.value === o.label;
                    return (
                      <button
                        key={o.id}
                        onClick={() => setAnswer(current, o.label)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-sm transition-all",
                          selected ? "border-primary bg-primary/5 font-medium shadow-sm" : "border-border hover:border-primary/40 hover:bg-muted",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold",
                            selected ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
                          )}
                        >
                          {LETTERS[i] ?? i + 1}
                        </span>
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {["text", "email", "phone", "number"].includes(current.type) && (
                <Input
                  autoFocus
                  className="h-12 text-base"
                  type={current.type === "number" ? "number" : current.type === "email" ? "email" : "text"}
                  placeholder={current.placeholder ?? ""}
                  value={(answers[current.id]?.value as string) ?? ""}
                  onChange={(e) => setAnswer(current, e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && advance()}
                />
              )}

              {current.type === "textarea" && (
                <Textarea
                  rows={4}
                  placeholder={current.placeholder ?? ""}
                  value={(answers[current.id]?.value as string) ?? ""}
                  onChange={(e) => setAnswer(current, e.target.value)}
                />
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Este quiz ainda não possui perguntas.</p>
          )}

          <div className="flex items-center gap-2 pt-1">
            {step > 0 && (
              <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
                Voltar
              </Button>
            )}
            <Button className="flex-1 h-11" disabled={!canAdvance() || mutation.isPending} onClick={advance}>
              {mutation.isPending ? "Enviando…" : isLast ? "Finalizar" : "Continuar"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------- Etapa de agendamento ------------------------- */

function SchedulingStep({
  calendarSlug,
  submissionId,
  title,
  subtitle,
}: {
  calendarSlug: string;
  submissionId: string;
  title: string;
  subtitle: string;
}) {
  const fetchCalendar = useServerFn(getPublicCalendar);
  const book = useServerFn(bookQuizSlot);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["quiz-calendar", calendarSlug],
    queryFn: () => fetchCalendar({ data: { slug: calendarSlug } }),
  });

  const [monthRef, setMonthRef] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const byDay = useMemo(() => {
    const map = new Map<string, { start: string }[]>();
    for (const s of data?.slots ?? []) {
      const d = new Date(s.start);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return map;
  }, [data]);

  const days = useMemo(() => {
    const first = new Date(monthRef.getFullYear(), monthRef.getMonth(), 1);
    const total = new Date(monthRef.getFullYear(), monthRef.getMonth() + 1, 0).getDate();
    const cells: (Date | null)[] = Array.from({ length: first.getDay() }, () => null);
    for (let d = 1; d <= total; d++) cells.push(new Date(monthRef.getFullYear(), monthRef.getMonth(), d));
    return cells;
  }, [monthRef]);

  const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const slots = selectedDay ? byDay.get(selectedDay) ?? [] : [];

  const confirm = () => {
    if (!slot) return;
    setSaving(true);
    book({ data: { submissionId, calendarSlug, startsAt: slot } })
      .then((res) => setDone(res.startsAt))
      .catch((e: Error) => {
        toast.error(e.message);
        refetch();
      })
      .finally(() => setSaving(false));
  };

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
        <div className="card-soft max-w-md p-8 text-center">
          <CalendarCheck className="mx-auto h-10 w-10 text-primary" />
          <h1 className="mt-4 text-lg font-semibold">Reunião confirmada!</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {new Date(done).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" })}
          </p>
          <p className="mt-4 text-xs text-muted-foreground">Você receberá lembretes antes do horário combinado.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-3xl">
        <div className="card-soft p-6 sm:p-8">
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          {data?.calendar && (
            <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> {data.calendar.duration} minutos · {data.calendar.timezone}
            </p>
          )}

          {isLoading ? (
            <p className="mt-6 text-sm text-muted-foreground">Carregando horários…</p>
          ) : !data ? (
            <p className="mt-6 text-sm text-muted-foreground">Agenda indisponível no momento.</p>
          ) : (
            <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_220px]">
              <div>
                <div className="flex items-center justify-between">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setMonthRef(new Date(monthRef.getFullYear(), monthRef.getMonth() - 1, 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <p className="text-sm font-medium capitalize">
                    {monthRef.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
                  </p>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setMonthRef(new Date(monthRef.getFullYear(), monthRef.getMonth() + 1, 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] uppercase text-muted-foreground">
                  {["dom", "seg", "ter", "qua", "qui", "sex", "sáb"].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-7 gap-1">
                  {days.map((d, i) => {
                    if (!d) return <span key={`e${i}`} />;
                    const key = keyOf(d);
                    const available = (byDay.get(key)?.length ?? 0) > 0;
                    const selected = selectedDay === key;
                    return (
                      <button
                        key={key}
                        disabled={!available}
                        onClick={() => {
                          setSelectedDay(key);
                          setSlot(null);
                        }}
                        className={cn(
                          "h-10 rounded-lg text-sm transition-colors",
                          selected
                            ? "bg-primary font-semibold text-primary-foreground"
                            : available
                              ? "bg-primary/10 font-medium text-foreground hover:bg-primary/20"
                              : "text-muted-foreground/40",
                        )}
                      >
                        {d.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Horários</p>
                <div className="mt-3 space-y-2">
                  {!selectedDay && <p className="text-sm text-muted-foreground">Selecione um dia.</p>}
                  {selectedDay && slots.length === 0 && <p className="text-sm text-muted-foreground">Sem horários neste dia.</p>}
                  {slots.map((s) => (
                    <button
                      key={s.start}
                      onClick={() => setSlot(s.start)}
                      className={cn(
                        "w-full rounded-lg border py-2.5 text-sm transition-colors",
                        slot === s.start ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
                      )}
                    >
                      {new Date(s.start).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <Button className="mt-6 h-11 w-full" disabled={!slot || saving} onClick={confirm}>
            {saving ? "Agendando…" : "Agendar horário"}
          </Button>
        </div>
      </div>
    </div>
  );
}
