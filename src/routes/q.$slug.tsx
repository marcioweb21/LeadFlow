import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarCheck, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { getPublicQuiz, submitQuiz, bookQuizSlot } from "@/lib/public-quiz.functions";
import { trackFormEvents } from "@/lib/form-analytics.functions";
import { firstTouch, getSessionId } from "@/lib/form-session";
import { getBookingPage, getBookingMonth, getBookingDay } from "@/lib/booking.functions";
import { Textarea } from "@/components/ui/textarea";

import { cn } from "@/lib/utils";
import { useMetaPixel, useOnceTracker } from "@/hooks/use-pixel";
import { browserIds, collectTracking, newEventId, trackPixel } from "@/lib/tracking";
import { RichTextView } from "@/components/rich-text-view";
import { QuizCanvas, QuizRequiredMark, QuizStepBadge, QuizSubmitRow } from "@/components/quiz/quiz-canvas";
import { QuizPhoneField } from "@/components/quiz/phone-field";
import { quizTokens, readQuizTheme, rgba } from "@/lib/quiz-theme";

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


function PublicQuizPage() {
  const data = Route.useLoaderData();
  const submit = useServerFn(submitQuiz);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { label: string; value: unknown }>>({});
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [result, setResult] = useState<{ scheduleEligible: boolean; scheduleRule: any } | null>(null);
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
      setResult({ scheduleEligible: res.scheduleEligible !== false, scheduleRule: res.scheduleRule ?? null });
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

  const theme = readQuizTheme(data.quiz.settings);
  const t = quizTokens(theme);

  const rule = result?.scheduleRule;
  const blocked = Boolean(schedulingCalendar) && result != null && result.scheduleEligible === false;

  if (sent && blocked) {
    const url = (rule?.altUrl ?? "").trim();
    return (
      <div
        className="flex min-h-[100dvh] items-center justify-center px-6 py-10 text-center"
        style={{ ...t.backgroundStyle, color: t.text }}
      >
        <div className="w-full max-w-2xl">
          <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">{rule?.blockedTitle}</h1>
          <p className="mt-4 whitespace-pre-line text-base leading-relaxed" style={{ color: t.subtleText }}>
            {rule?.blockedMessage}
          </p>
          {rule?.altEnabled && url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="mt-8 inline-flex items-center justify-center px-8 py-3 text-sm font-bold transition-opacity hover:opacity-90"
              style={{ backgroundColor: t.accent, color: t.accentText, borderRadius: t.radius }}
            >
              {rule.altLabel}
            </a>
          )}
        </div>
      </div>
    );
  }

  if (sent && schedulingCalendar && submissionId && result?.scheduleEligible !== false) {
    return (
      <SchedulingStep
        calendarSlug={schedulingCalendar.slug}
        submissionId={submissionId}
        title={data.schedulingTitle}
        subtitle={data.schedulingSubtitle}
        successMessage={rule?.thankYouScheduled ?? "Você receberá lembretes antes do horário combinado."}
      />
    );
  }

  if (sent) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-6 text-center" style={{ ...t.backgroundStyle, color: t.text }}>
        <div className="w-full max-w-2xl">
          <CheckCircle2 className="mx-auto h-12 w-12" style={{ color: t.accent }} />
          <h1 className="mt-6 text-3xl font-semibold sm:text-4xl">Respostas enviadas</h1>
          <p className="mt-3 text-base" style={{ color: t.subtleText }}>
            {thankYou}
          </p>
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

  const okLabel = mutation.isPending
    ? "Enviando…"
    : isLast
      ? "Finalizar"
      : (current?.type === "content" && (current.config?.["ctaLabel"] as string)) || "OK";

  /** Linha inferior/caixa do campo, conforme o estilo escolhido. */
  const fieldStyle = (focused = false): CSSProperties => {
    const color = focused ? theme.accent : t.line;
    if (theme.fieldStyle === "minimal") return { borderBottom: `1px solid ${color}` };
    if (theme.fieldStyle === "line") return { backgroundColor: t.surface, borderBottom: `2px solid ${color}`, borderRadius: t.radius, padding: "0 14px" };
    return { borderBottom: `2px solid ${color}` };
  };

  return (
    <QuizCanvas
      theme={theme}
      step={step + 1}
      total={totalSteps}
      canPrev={step > 0}
      canNext={canAdvance() && !mutation.isPending}
      onPrev={() => setStep((s) => Math.max(0, s - 1))}
      onNext={advance}
    >
      {current ? (
        <div key={current.id} className="animate-fade-in">
          <div className="flex items-start gap-4">
            <div className="pt-1.5">
              <QuizStepBadge theme={theme} n={step + 1} />
            </div>
            <h1 className="text-3xl font-semibold leading-[1.15] tracking-tight sm:text-5xl">
              <RichTextView
                as="span"
                className="[&>p]:inline"
                html={current.config?.["labelHtml"] as string}
                legacy={current.label}
              />{current.required && current.type !== "content" && <QuizRequiredMark theme={theme} />}
            </h1>
          </div>

          {current.description && (
            <p className="mt-5 whitespace-pre-line text-base leading-relaxed sm:text-lg" style={{ color: t.subtleText }}>
              <RichTextView as="span" html={current.config?.["descriptionHtml"] as string} legacy={current.description} />
            </p>
          )}

          {current.type === "content" && (
            <>
              {Array.isArray(current.config?.["bullets"]) && current.config!["bullets"].length > 0 && (
                <ul className="mt-7 space-y-3">
                  {(current.config!["bullets"] as { icon?: string; text?: string }[]).map((b, i) => (
                    <li key={i} className="flex items-start gap-3 text-base sm:text-lg">
                      <span className="mt-0.5 shrink-0">{b.icon || "•"}</span>
                      <span>
                        <RichText text={b.text ?? ""} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {current.config?.["footnote"] && (
                <p className="mt-7 whitespace-pre-line pt-4 text-sm italic" style={{ color: t.subtleText, borderTop: `1px solid ${t.line}` }}>
                  <RichTextView as="span" html={current.config["footnoteHtml"] as string} legacy={current.config["footnote"] as string} />
                </p>
              )}
            </>
          )}

          {(current.type === "single" || current.type === "multiple") && (
            <div className="mt-8 space-y-3">
              {current.options.map((o, i) => {
                const selected = answers[current.id]?.value === o.label;
                return (
                  <button
                    key={o.id}
                    onClick={() => setAnswer(current, o.label)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-base transition-all sm:text-lg"
                    style={{
                      borderRadius: t.radius === "9999px" ? "16px" : t.radius,
                      border: `1px solid ${selected ? theme.accent : t.line}`,
                      backgroundColor: selected ? rgba(theme.accent, 0.12) : "transparent",
                      color: t.text,
                    }}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-xs font-bold"
                      style={
                        selected
                          ? { backgroundColor: theme.accent, color: t.accentText }
                          : { border: `1px solid ${t.line}`, color: t.subtleText }
                      }
                    >
                      {LETTERS[i] ?? i + 1}
                    </span>
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}

          {current.type === "phone" && (
            <div className="mt-10">
              <QuizPhoneField
                theme={theme}
                autoFocus
                value={(answers[current.id]?.value as string) ?? ""}
                placeholder={current.placeholder ?? ""}
                onChange={(v) => setAnswer(current, v)}
                onEnter={advance}
              />
            </div>
          )}

          {["text", "email", "number"].includes(current.type) && (
            <input
              autoFocus
              className="mt-10 w-full bg-transparent pb-3 text-2xl outline-none sm:text-3xl"
              style={{ ...fieldStyle(), color: t.text }}
              type={current.type === "number" ? "number" : current.type === "email" ? "email" : "text"}
              placeholder={current.placeholder ?? ""}
              value={(answers[current.id]?.value as string) ?? ""}
              onChange={(e) => setAnswer(current, e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && advance()}
            />
          )}

          {current.type === "textarea" && (
            <textarea
              rows={3}
              className="mt-10 w-full resize-none bg-transparent pb-3 text-xl outline-none sm:text-2xl"
              style={{ ...fieldStyle(), color: t.text }}
              placeholder={current.placeholder ?? ""}
              value={(answers[current.id]?.value as string) ?? ""}
              onChange={(e) => setAnswer(current, e.target.value)}
            />
          )}

          <QuizSubmitRow theme={theme} label={okLabel} disabled={!canAdvance() || mutation.isPending} onClick={advance} />
        </div>
      ) : (
        <p className="text-base" style={{ color: t.subtleText }}>
          Este formulário ainda não possui perguntas.
        </p>
      )}
    </QuizCanvas>
  );
}



/* ------------------------- Etapa de agendamento ------------------------- */

const DAY_HINT: Record<string, string> = {
  AVAILABLE: "Horários disponíveis",
  PARTIALLY_AVAILABLE: "Poucos horários",
  FULLY_BOOKED: "Agenda cheia",
  PAST: "Data passada",
  WINDOW_RESTRICTED: "Fora do período liberado",
  MANUALLY_BLOCKED: "Bloqueado",
  NON_WORKING_DAY: "Sem atendimento",
};

function SchedulingStep({
  calendarSlug,
  submissionId,
  title,
  subtitle,
  successMessage,
}: {
  calendarSlug: string;
  submissionId: string;
  title: string;
  subtitle: string;
  successMessage: string;
}) {
  const fetchPage = useServerFn(getBookingPage);
  const fetchMonth = useServerFn(getBookingMonth);
  const fetchDay = useServerFn(getBookingDay);
  const book = useServerFn(bookQuizSlot);

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["quiz-booking-page", calendarSlug],
    queryFn: () => fetchPage({ data: { slug: calendarSlug } }),
  });

  const monthQuery = useQuery({
    queryKey: ["quiz-booking-month", calendarSlug, cursor.year, cursor.month],
    queryFn: () => fetchMonth({ data: { slug: calendarSlug, year: cursor.year, month: cursor.month } }),
    staleTime: 30_000,
  });

  const dayQuery = useQuery({
    queryKey: ["quiz-booking-day", calendarSlug, selectedDay],
    queryFn: () => fetchDay({ data: { slug: calendarSlug, date: selectedDay! } }),
    enabled: Boolean(selectedDay),
    staleTime: 15_000,
  });

  const dayMap = useMemo(
    () => new Map((monthQuery.data?.days ?? []).map((d: any) => [d.date, d])),
    [monthQuery.data],
  );

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(cursor.year, cursor.month - 1, 1));
    const total = new Date(Date.UTC(cursor.year, cursor.month, 0)).getUTCDate();
    const out: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
    for (let d = 1; d <= total; d++) {
      out.push(`${cursor.year}-${String(cursor.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    return out;
  }, [cursor]);

  const shiftMonth = (delta: number) => {
    setSelectedDay(null);
    setSlot(null);
    setCursor((c) => {
      const next = new Date(Date.UTC(c.year, c.month - 1 + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 };
    });
  };

  const timezone = data?.calendar.timezone ?? "America/Sao_Paulo";
  const slots = (dayQuery.data?.slots ?? []).filter((s: any) => s.available);

  const confirm = () => {
    if (!slot) return;
    setSaving(true);
    book({ data: { submissionId, calendarSlug, startsAt: slot } })
      .then((res) => setDone(res.startsAt))
      .catch((e: Error) => {
        toast.error(e.message);
        setSlot(null);
        dayQuery.refetch();
        monthQuery.refetch();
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
            {new Date(done).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short", timeZone: timezone })}
          </p>
          <p className="mt-4 whitespace-pre-line text-xs text-muted-foreground">{successMessage}</p>
        </div>
      </div>
    );
  }

  const selectedDate = selectedDay ? new Date(`${selectedDay}T12:00:00`) : null;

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
                  <button className="rounded-md p-1 text-muted-foreground hover:bg-muted" onClick={() => shiftMonth(-1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <p className="text-sm font-medium capitalize">
                    {new Date(Date.UTC(cursor.year, cursor.month - 1, 1)).toLocaleDateString("pt-BR", {
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    })}
                  </p>
                  <button className="rounded-md p-1 text-muted-foreground hover:bg-muted" onClick={() => shiftMonth(1)}>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-7 gap-y-1 text-center text-[10px] uppercase tracking-wide text-muted-foreground">
                  {["dom", "seg", "ter", "qua", "qui", "sex", "sáb"].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-7 gap-y-1">
                  {cells.map((key, i) => {
                    if (!key) return <span key={`e${i}`} />;
                    const info: any = dayMap.get(key);
                    const status = info?.status ?? "WINDOW_RESTRICTED";
                    const available = status === "AVAILABLE" || status === "PARTIALLY_AVAILABLE";
                    const selected = selectedDay === key;
                    return (
                      <div key={key} className="flex justify-center">
                        <button
                          disabled={!available}
                          title={DAY_HINT[status]}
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
                                : "text-muted-foreground/35",
                          )}
                        >
                          {Number(key.slice(-2))}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" /> {timezone}
                  {monthQuery.data ? ` · janela de ${monthQuery.data.windowDays} dias` : ""}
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
                {selectedDay && dayQuery.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
                {selectedDay && !dayQuery.isLoading && slots.length === 0 && (
                  <p className="text-sm text-muted-foreground">Sem horários neste dia.</p>
                )}
                {slots.map((s: any) => (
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
                    {new Date(s.start).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: timezone })}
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
