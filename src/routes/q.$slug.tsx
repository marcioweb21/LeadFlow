import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarCheck, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { getPublicQuiz, submitQuiz, bookQuizSlot } from "@/lib/public-quiz.functions";
import { trackFormEvents } from "@/lib/form-analytics.functions";
import { firstTouch, getSessionId } from "@/lib/form-session";
import { getPublicCalendar } from "@/lib/scheduling.functions";
import { Textarea } from "@/components/ui/textarea";

import { cn } from "@/lib/utils";
import { useMetaPixel, useOnceTracker } from "@/hooks/use-pixel";
import { browserIds, collectTracking, newEventId, trackPixel } from "@/lib/tracking";
import { RichTextView } from "@/components/rich-text-view";
import { FlowRunner, type FlowResult } from "@/components/flow/runner";
import { flatBlocks, type FlowDoc } from "@/lib/flow/types";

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
  component: PublicQuizRoute,
});

const LETTERS = "ABCDEFGHIJ".split("");

/** Renderiza **negrito** dentro de um texto simples. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
      )}
    </>
  );
}


/**
 * Dispatcher: se existir uma versão publicada do construtor visual, o funil novo
 * é renderizado. Caso contrário, o quiz atual (em produção) segue intacto.
 */
function PublicQuizRoute() {
  const data = Route.useLoaderData();
  if ((data as any).flow) return <PublicFlowPage />;
  return <PublicQuizPage />;
}

function PublicFlowPage() {
  const data = Route.useLoaderData();
  const doc = (data as any).flow as FlowDoc;
  const submit = useServerFn(submitQuiz);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useMetaPixel(data.metaPixelId);
  const once = useOnceTracker();
  const leadEventId = useRef<string | null>(null);

  const complete = async (result: FlowResult) => {
    if (submissionId || busy) return;
    setBusy(true);
    const tracking: Record<string, string> = { ...collectTracking(), landing_page: window.location.href };
    const ids = browserIds();
    if (ids.fbp) tracking["fbp"] = ids.fbp;
    if (ids.fbc) tracking["fbc"] = ids.fbc;
    leadEventId.current = leadEventId.current ?? newEventId("lead");

    const pick = (key: string) => {
      for (const { block } of flatBlocks(doc)) {
        if (block.kind === "question" && block.fieldKey === key) {
          const v = result.answers[block.key];
          if (typeof v === "string" && v.trim()) return v.trim();
        }
      }
      return undefined;
    };

    try {
      const res = await submit({
        data: {
          quizId: data.quiz.id as string,
          answers: Object.entries(result.answers).map(([key, value]) => ({ label: key, value })),
          contact: {
            name: pick("name") ?? "Lead do formulário",
            whatsapp: pick("whatsapp"),
            email: pick("email"),
            company: pick("company"),
            instagram: pick("instagram"),
          },
          tracking,
          eventId: leadEventId.current,
          sessionId: getSessionId(),
          firstTouch: firstTouch(tracking),
          flow: {
            answers: result.answers as Record<string, unknown>,
            tags: result.tags,
            classification: result.classification ?? null,
            calendar: result.calendar,
          },
        },
      });
      setSubmissionId(res.submissionId ?? null);
      once("lead", () =>
        trackPixel("Lead", { content_name: data.quiz.name as string, content_category: res.classification }, { eventId: res.eventId ?? undefined }),
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const calendarSlug = doc.settings.calendarSlug ?? data.schedulingCalendar?.slug ?? null;

  return (
    <div className="min-h-screen">
      <FlowRunner
        doc={doc}
        busy={busy}
        onComplete={complete}
        calendarSlot={(result) =>
          calendarSlug && submissionId && result.calendar ? (
            <SchedulingStep calendarSlug={calendarSlug} submissionId={submissionId} title={data.schedulingTitle} subtitle={data.schedulingSubtitle} />
          ) : (
            <div className="text-center">
              <h1 className="text-2xl font-semibold">{result.finalMessage?.title}</h1>
              <p className="mt-3 text-sm opacity-70">{result.finalMessage?.text}</p>
            </div>
          )
        }
      />
    </div>
  );
}

function PublicQuizPage() {
  const data = Route.useLoaderData();
  const submit = useServerFn(submitQuiz);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { label: string; value: unknown }>>({});
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  useMetaPixel(data.metaPixelId);
  const once = useOnceTracker();
  const leadEventId = useRef<string | null>(null);
  const track = useServerFn(trackFormEvents);
  const sessionId = useRef<string>("");
  const started = useRef(false);

  /** Envia eventos de analytics do formulário (silencioso: nunca bloqueia o preenchimento). */
  const sendEvents = (events: { name: string; stepId?: string | null; stepNumber?: number | null; stepName?: string | null }[]) => {
    if (typeof window === "undefined" || !events.length) return;
    if (!sessionId.current) sessionId.current = getSessionId();
    const tracking: Record<string, string> = { ...collectTracking(), landing_page: window.location.href };
    track({
      data: {
        formId: data.quiz.id as string,
        sessionId: sessionId.current,
        events: events.map((e) => ({ ...e, occurredAt: new Date().toISOString() })) as any,
        tracking,
      },
    }).catch(() => undefined);
  };

  /** Marca o início real do preenchimento (primeira interação com um campo). */
  const markFormStart = () => {
    if (started.current) return;
    started.current = true;
    sendEvents([{ name: "FormStart" }]);
  };

  /** ViewContent no primeiro contato real com o quiz (uma única vez). */
  const markStarted = () => {
    once("view-content", () => trackPixel("ViewContent", { content_name: data.quiz.name as string, content_type: "quiz" }));
    markFormStart();
  };

  const questions = data.questions as {
    id: string;
    type: string;
    label: string;
    description: string | null;
    placeholder: string | null;
    field_key: string | null;
    required: boolean;
    config: Record<string, any> | null;
    options: { id: string; label: string; value: string }[];
  }[];


  const totalSteps = questions.length;
  const current = questions[step];

  // FormView (uma vez por sessão) — deduplicado também no servidor.
  useEffect(() => {
    sendEvents([{ name: "FormView" }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cada etapa visualizada é registrada individualmente.
  useEffect(() => {
    if (!current) return;
    sendEvents([{ name: "FormStepView", stepId: current.id, stepNumber: step + 1, stepName: current.label || `Etapa ${step + 1}` }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);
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
      // UTMs preservadas desde a landing page (primeiro toque vence).
      const tracking: Record<string, string> = { ...collectTracking(), landing_page: window.location.href };
      const ids = browserIds();
      if (ids.fbp) tracking["fbp"] = ids.fbp;
      if (ids.fbc) tracking["fbc"] = ids.fbc;
      leadEventId.current = leadEventId.current ?? newEventId("lead");
      return submit({
        data: {
          quizId: data.quiz.id as string,
          answers: Object.entries(answers).map(([questionId, a]) => ({ questionId, label: a.label, value: a.value })),
          contact: contactFrom(),
          tracking,
          eventId: leadEventId.current,
          sessionId: sessionId.current || getSessionId(),
          firstTouch: firstTouch(tracking),
        },
      });
    },
    onSuccess: (res) => {
      setSubmissionId(res.submissionId ?? null);
      setSent(true);
      // Lead somente após o lead ser salvo com sucesso no banco, uma única vez.
      once("lead", () =>
        trackPixel(
          "Lead",
          { content_name: data.quiz.name as string, content_category: res.classification },
          { eventId: res.eventId ?? leadEventId.current ?? undefined },
        ),
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setAnswer = (question: (typeof questions)[number], label: string) => (
    markStarted(),
    setAnswers((a) => ({ ...a, [question.id]: { label: question.label, value: `${label}` } })));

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
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-xl rounded-2xl bg-card p-10 text-center shadow-[0_1px_3px_rgba(0,0,0,0.06),0_12px_40px_rgba(0,0,0,0.06)]">
          <CheckCircle2 className="mx-auto h-10 w-10 text-quiz" />
          <h1 className="mt-4 text-2xl font-normal">Respostas enviadas</h1>
          <p className="mt-2 text-sm text-muted-foreground">{thankYou}</p>
        </div>
      </div>
    );
  }

  const canAdvance = () => {
    if (!current) return false;
    if (current.type === "content") return true;
    return !current.required || Boolean(answers[current.id]);
  };


  const advance = () => {
    if (!canAdvance()) return;
    markStarted();
    if (mutation.isPending) return;
    if (current) {
      sendEvents([
        { name: "FormStepComplete", stepId: current.id, stepNumber: step + 1, stepName: current.label || `Etapa ${step + 1}` },
        ...(current.type === "content" ? [{ name: "CTA_Click", stepId: current.id, stepNumber: step + 1 }] : []),
      ]);
    }
    if (isLast) mutation.mutate();
    else setStep((s) => s + 1);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-2xl">
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-quiz transition-all" style={{ width: `${((step + 1) / Math.max(totalSteps, 1)) * 100}%` }} />
        </div>

        <div className="mt-3 rounded-2xl bg-card px-7 py-10 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_12px_40px_rgba(0,0,0,0.06)] sm:px-12 sm:py-14">
          {current ? (
            <>
              <h1 className="text-2xl font-normal leading-snug tracking-tight sm:text-[26px]">
                <RichTextView as="span" html={current.config?.["labelHtml"] as string} legacy={current.label} />
                {current.required && current.type !== "content" && <span className="text-destructive">*</span>}
              </h1>
              {current.description && (
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  <RichTextView as="span" html={current.config?.["descriptionHtml"] as string} legacy={current.description} />
                </p>
              )}

              {current.type === "content" && (
                <>
                  {Array.isArray(current.config?.["bullets"]) && current.config!["bullets"].length > 0 && (
                    <ul className="mt-6 space-y-2.5">
                      {(current.config!["bullets"] as { icon?: string; text?: string }[]).map((b, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-[15px] text-foreground/85">
                          <span className="mt-0.5 shrink-0">{b.icon || "•"}</span>
                          <span>
                            <RichText text={b.text ?? ""} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {current.config?.["footnote"] && (
                    <p className="mt-6 whitespace-pre-line border-t border-border pt-4 text-sm italic text-muted-foreground">
                      <RichTextView as="span" html={current.config["footnoteHtml"] as string} legacy={current.config["footnote"] as string} />
                    </p>
                  )}
                </>
              )}

              {(current.type === "single" || current.type === "multiple") && (

                <div className="mt-7 space-y-2.5">
                  {current.options.map((o, i) => {
                    const selected = answers[current.id]?.value === o.label;
                    return (
                      <button
                        key={o.id}
                        onClick={() => setAnswer(current, o.label)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-left text-sm transition-all",
                          selected
                            ? "border-quiz bg-quiz-soft/40 text-foreground"
                            : "border-border hover:border-quiz/50 hover:bg-quiz-soft/20",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded border text-[11px] font-semibold",
                            selected ? "border-quiz bg-quiz text-quiz-foreground" : "border-border text-muted-foreground",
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
                <input
                  autoFocus
                  className="mt-8 w-full border-0 border-b border-quiz-line bg-transparent pb-2 text-lg outline-none placeholder:text-muted-foreground/60 focus:border-quiz"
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
                  className="mt-8 rounded-lg border-quiz-line/60 text-base"
                  placeholder={current.placeholder ?? ""}
                  value={(answers[current.id]?.value as string) ?? ""}
                  onChange={(e) => setAnswer(current, e.target.value)}
                />
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Este quiz ainda não possui perguntas.</p>
          )}

          <div className="mt-9 flex items-center gap-3">
            <button
              disabled={!canAdvance() || mutation.isPending}
              onClick={advance}
              className="rounded-full bg-quiz px-8 py-3 text-sm font-semibold text-quiz-foreground shadow-[0_6px_16px_rgba(59,90,246,0.28)] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {mutation.isPending
                ? "Enviando…"
                : isLast
                  ? "Finalizar"
                  : (current?.type === "content" && (current.config?.["ctaLabel"] as string)) || "Continuar"}

            </button>
            {step > 0 && (
              <button onClick={() => setStep((s) => s - 1)} className="text-sm text-muted-foreground hover:text-foreground">
                Voltar
              </button>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            pressione <span className="rounded border border-border px-1 py-0.5 font-mono text-[10px]">Enter ↵</span>
          </p>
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
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-2xl bg-card p-10 text-center shadow-[0_1px_3px_rgba(0,0,0,0.06),0_12px_40px_rgba(0,0,0,0.06)]">
          <CalendarCheck className="mx-auto h-10 w-10 text-quiz" />
          <h1 className="mt-4 text-xl font-normal">Reunião confirmada!</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {new Date(done).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" })}
          </p>
          <p className="mt-4 text-xs text-muted-foreground">Você receberá lembretes antes do horário combinado.</p>
        </div>
      </div>
    );
  }

  const selectedDate = selectedDay ? new Date(`${selectedDay}T12:00:00`) : null;
  const todayKey = keyOf(new Date());

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-3xl rounded-2xl bg-card px-7 py-9 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_12px_40px_rgba(0,0,0,0.06)] sm:px-10">
        <h1 className="text-2xl font-normal tracking-tight">{title}</h1>
        <p className="mt-2 max-w-lg text-sm text-muted-foreground">{subtitle}</p>

        {data?.calendar && (
          <div className="mt-6 flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-quiz text-quiz-foreground">
              <CalendarCheck className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-semibold">{data.calendar.name}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> {data.calendar.duration} minutos
              </p>
            </div>
          </div>
        )}

        {isLoading ? (
          <p className="mt-8 text-sm text-muted-foreground">Carregando horários…</p>
        ) : !data ? (
          <p className="mt-8 text-sm text-muted-foreground">Agenda indisponível no momento.</p>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold">Selecione uma data</p>
              <div className="mt-2 rounded-xl border border-border p-4">
                <div className="flex items-center justify-between">
                  <button
                    className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                    onClick={() => setMonthRef(new Date(monthRef.getFullYear(), monthRef.getMonth() - 1, 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <p className="text-sm font-medium capitalize">
                    {monthRef.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
                  </p>
                  <button
                    className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                    onClick={() => setMonthRef(new Date(monthRef.getFullYear(), monthRef.getMonth() + 1, 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-7 gap-y-1 text-center text-[10px] uppercase tracking-wide text-muted-foreground">
                  {["dom", "seg", "ter", "qua", "qui", "sex", "sáb"].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-7 gap-y-1">
                  {days.map((d, i) => {
                    if (!d) return <span key={`e${i}`} />;
                    const key = keyOf(d);
                    const available = (byDay.get(key)?.length ?? 0) > 0;
                    const selected = selectedDay === key;
                    return (
                      <div key={key} className="flex justify-center">
                        <button
                          disabled={!available}
                          onClick={() => {
                            setSelectedDay(key);
                            setSlot(null);
                          }}
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-full text-[13px] transition-colors",
                            selected
                              ? "bg-quiz font-semibold text-quiz-foreground"
                              : available
                                ? "bg-quiz-soft/60 font-medium text-quiz hover:bg-quiz-soft"
                                : key === todayKey
                                  ? "border border-dashed border-quiz-line text-muted-foreground/60"
                                  : "text-muted-foreground/35",
                          )}
                        >
                          {d.getDate()}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" /> {data.calendar.timezone}
                </p>
              </div>
            </div>

            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold capitalize text-quiz">
                <CalendarCheck className="h-3.5 w-3.5" />
                {selectedDate
                  ? selectedDate.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })
                  : "Selecione uma data"}
              </p>
              <div className="mt-2 space-y-2.5">
                {!selectedDay && <p className="text-sm text-muted-foreground">Escolha um dia no calendário.</p>}
                {selectedDay && slots.length === 0 && <p className="text-sm text-muted-foreground">Sem horários neste dia.</p>}
                {slots.map((s) => (
                  <button
                    key={s.start}
                    onClick={() => setSlot(s.start)}
                    className={cn(
                      "w-full rounded-lg border py-2.5 text-sm font-medium transition-colors",
                      slot === s.start
                        ? "border-quiz bg-quiz text-quiz-foreground"
                        : "border-quiz-line/70 text-quiz hover:bg-quiz-soft/40",
                    )}
                  >
                    {new Date(s.start).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          disabled={!slot || saving}
          onClick={confirm}
          className="mt-7 flex w-full items-center justify-center gap-2 rounded-lg bg-quiz py-3 text-sm font-semibold text-quiz-foreground shadow-[0_6px_16px_rgba(59,90,246,0.28)] transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Check className="h-4 w-4" /> {saving ? "Agendando…" : "Agendar horário"}
        </button>
      </div>
    </div>
  );
}

