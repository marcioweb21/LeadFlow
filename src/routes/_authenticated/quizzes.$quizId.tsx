import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { getQuiz, saveQuiz, setQuizStatus, listSegments } from "@/lib/quiz.functions";
import { FormAnalyticsPanel } from "@/components/form-analytics-panel";
import { FormLeadsPanel } from "@/components/form-leads-panel";
import { listCalendars } from "@/lib/scheduling.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { htmlToText } from "@/lib/rich-text";
import { QuizAppearancePanel } from "@/components/quiz/appearance-panel";
import { StructurePanel } from "@/components/quiz/builder-structure";
import { BuilderCanvas } from "@/components/quiz/builder-canvas";
import { QuestionProperties } from "@/components/quiz/question-properties";
import { duplicateQuestion, newQuestion, type BuilderQuestion } from "@/components/quiz/builder-types";
import { DEFAULT_QUIZ_THEME, readQuizTheme, type QuizTheme } from "@/lib/quiz-theme";

export const Route = createFileRoute("/_authenticated/quizzes/$quizId")({
  head: () => ({
    meta: [
      { title: "Construtor de formulários — Lead Flow" },
      { name: "description", content: "Monte perguntas, opções com pontuação e faixas de classificação do seu formulário de qualificação." },
      { property: "og:title", content: "Construtor de formulários" },
      { property: "og:description", content: "Perguntas, pontuação e classificação automática." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuizEditor,
});

type Tab = "editor" | "aparencia" | "config" | "analytics" | "leads";

const TABS: [Tab, string][] = [
  ["editor", "Editor"],
  ["aparencia", "Aparência"],
  ["config", "Configurações"],
  ["analytics", "Analytics"],
  ["leads", "Leads"],
];

function QuizEditor() {
  const { quizId } = Route.useParams();
  const queryClient = useQueryClient();
  const fetchQuiz = useServerFn(getQuiz);
  const save = useServerFn(saveQuiz);
  const status = useServerFn(setQuizStatus);

  const { data, isLoading } = useQuery({ queryKey: ["quiz", quizId], queryFn: () => fetchQuiz({ data: { id: quizId } }) });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [slug, setSlug] = useState("");
  const [thankYou, setThankYou] = useState("");
  const [ranges, setRanges] = useState<{ label: string; min: number; max: number }[]>([]);
  const [questions, setQuestionsState] = useState<BuilderQuestion[]>([]);
  const [past, setPast] = useState<BuilderQuestion[][]>([]);
  const [future, setFuture] = useState<BuilderQuestion[][]>([]);
  const [selected, setSelected] = useState(0);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [tab, setTab] = useState<Tab>("editor");
  const [theme, setTheme] = useState<QuizTheme>(DEFAULT_QUIZ_THEME);
  const [segment, setSegment] = useState("");
  const [pixelMode, setPixelMode] = useState<"global" | "custom">("global");
  const [pixelId, setPixelId] = useState("");
  const [dirty, setDirty] = useState(false);
  const hydrating = useRef(true);

  const [scheduling, setScheduling] = useState<{ enabled: boolean; calendarId: string; title: string; subtitle: string }>({
    enabled: false,
    calendarId: "",
    title: "Escolha uma data e horário",
    subtitle: "Selecione o melhor momento para a sua reunião.",
  });
  const [scheduleRule, setScheduleRule] = useState({
    enabled: false,
    minScore: 0,
    blockedTitle: "Seu perfil ainda não está qualificado para agendar uma reunião.",
    blockedMessage:
      "Com base nas respostas fornecidas, neste momento seu perfil não atende aos critérios necessários para agendar uma reunião estratégica.",
    altEnabled: false,
    altLabel: "Falar com nossa equipe",
    altUrl: "",
    thankYouScheduled: "Você receberá lembretes antes do horário combinado.",
  });

  const fetchSegments = useServerFn(listSegments);
  const { data: segments } = useQuery({ queryKey: ["segments"], queryFn: () => fetchSegments() });
  const fetchCalendars = useServerFn(listCalendars);
  const { data: calendars } = useQuery({ queryKey: ["calendars"], queryFn: () => fetchCalendars() });

  /** Atualiza perguntas guardando histórico para desfazer/refazer. */
  const setQuestions = useCallback(
    (updater: (prev: BuilderQuestion[]) => BuilderQuestion[]) => {
      setQuestionsState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setPast((p) => [...p.slice(-49), prev]);
        setFuture([]);
        return next;
      });
      setDirty(true);
    },
    [],
  );

  useEffect(() => {
    if (!data) return;
    hydrating.current = true;
    setName(data.quiz.name);
    setDescription(data.quiz.description ?? "");
    setSlug(data.quiz.slug);
    const settings = (data.quiz.settings ?? {}) as Record<string, any>;
    setThankYou(settings["thankYou"] ?? "Obrigado! Em breve entraremos em contato.");
    setTheme(readQuizTheme(settings));
    const sch = settings["scheduling"] ?? {};
    setScheduling({
      enabled: Boolean(sch.enabled),
      calendarId: sch.calendarId ?? "",
      title: sch.title ?? "Escolha uma data e horário",
      subtitle: sch.subtitle ?? "Selecione o melhor momento para a sua reunião.",
    });
    const rule = settings["scheduleRule"] ?? {};
    setScheduleRule({
      enabled: Boolean(rule.enabled),
      minScore: Number(rule.minScore ?? 0),
      blockedTitle: rule.blockedTitle ?? "Seu perfil ainda não está qualificado para agendar uma reunião.",
      blockedMessage:
        rule.blockedMessage ??
        "Com base nas respostas fornecidas, neste momento seu perfil não atende aos critérios necessários para agendar uma reunião estratégica.",
      altEnabled: Boolean(rule.altEnabled),
      altLabel: rule.altLabel ?? "Falar com nossa equipe",
      altUrl: rule.altUrl ?? "",
      thankYouScheduled: rule.thankYouScheduled ?? "Você receberá lembretes antes do horário combinado.",
    });
    setSegment(((data.quiz as any).segment as string) ?? "");
    setPixelMode(((data.quiz as any).pixel_mode as string) === "custom" ? "custom" : "global");
    setPixelId(((data.quiz as any).pixel_id as string) ?? "");
    setRanges((data.quiz.score_ranges as { label: string; min: number; max: number }[]) ?? []);
    setQuestionsState(
      data.questions.map((q, i) => ({
        type: q.type,
        label: q.label ?? "",
        description: q.description,
        placeholder: q.placeholder,
        field_key: q.field_key,
        required: q.required ?? false,
        position: i,
        config: (q.config ?? {}) as Record<string, unknown>,
        logic: (q.logic ?? { conditions: [], mode: "all" }) as Record<string, unknown>,
        options: (q.options ?? []).map((o, j) => ({ label: o.label, value: o.value ?? o.label, score: o.score ?? 0, position: j })),
      })),
    );
    setPast([]);
    setFuture([]);
    setDirty(false);
    hydrating.current = false;
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          id: quizId,
          name,
          description: description || null,
          slug,
          settings: {
            thankYou,
            appearance: theme,
            scheduling: {
              enabled: scheduling.enabled && Boolean(scheduling.calendarId),
              calendarId: scheduling.calendarId || null,
              title: scheduling.title,
              subtitle: scheduling.subtitle,
            },
            scheduleRule,
          },
          segment: segment || null,
          pixelMode,
          pixelId: pixelId || null,
          scoreRanges: ranges,
          questions: questions.map((q, i) => ({
            ...q,
            position: i,
            options: q.options.map((o, j) => ({ ...o, value: o.value || o.label, position: j })),
          })),
        },
      }),
    onSuccess: () => {
      setDirty(false);
      toast.success("Formulário salvo");
      queryClient.invalidateQueries({ queryKey: ["quiz", quizId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const markDirty = () => {
    if (!hydrating.current) setDirty(true);
  };

  const patchQuestion = (index: number, patch: Partial<BuilderQuestion>) =>
    setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, ...patch } : q)));

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((qs) => {
      const next = [...qs];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
    setSelected(target);
  };

  const reorder = (from: number, to: number) => {
    setQuestions((qs) => {
      const next = [...qs];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item!);
      return next;
    });
    setSelected(to);
  };

  const duplicate = (index: number) => {
    const source = questions[index];
    if (!source) return;
    setQuestions((qs) => [...qs.slice(0, index + 1), duplicateQuestion(source), ...qs.slice(index + 1)]);
    setSelected(index + 1);
    toast.success("Pergunta duplicada");
  };

  const remove = (index: number) => {
    const removed = questions[index];
    setQuestions((qs) => qs.filter((_, i) => i !== index));
    setSelected((s) => Math.max(0, Math.min(s, questions.length - 2)));
    toast("Item excluído", {
      action: {
        label: "Desfazer",
        onClick: () => {
          if (!removed) return;
          setQuestions((qs) => [...qs.slice(0, index), removed, ...qs.slice(index)]);
          setSelected(index);
        },
      },
    });
  };

  const addQuestion = (type: string) => {
    setQuestions((qs) => [...qs, newQuestion(qs.length, type)]);
    setSelected(questions.length);
  };

  const undo = () => {
    setPast((p) => {
      if (!p.length) return p;
      const prev = p[p.length - 1]!;
      setFuture((f) => [questions, ...f]);
      setQuestionsState(prev);
      setDirty(true);
      return p.slice(0, -1);
    });
  };

  const redo = () => {
    setFuture((f) => {
      if (!f.length) return f;
      const next = f[0]!;
      setPast((p) => [...p, questions]);
      setQuestionsState(next);
      setDirty(true);
      return f.slice(1);
    });
  };

  const published = data?.quiz.status === "published";
  const publicUrl = typeof window !== "undefined" ? `${window.location.origin}/q/${slug}` : `/q/${slug}`;
  const current = questions[selected];
  const sampleQuestion = useMemo(
    () => htmlToText((questions[0]?.config?.["labelHtml"] as string) ?? "") || questions[0]?.label,
    [questions],
  );

  return (
    <AppShell
      title={isLoading ? "Carregando…" : name || "Formulário"}
      subtitle="Construtor visual: estrutura, pré-visualização e propriedades."
      actions={
        <>
          <span className="mr-1 hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
            {saveMutation.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando…
              </>
            ) : dirty ? (
              "Alterações não salvas"
            ) : (
              <>
                <Check className="h-3.5 w-3.5 text-primary" /> Salvo
              </>
            )}
          </span>
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Desfazer" disabled={!past.length} onClick={undo}>
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Refazer" disabled={!future.length} onClick={redo}>
            <Redo2 className="h-4 w-4" />
          </Button>
          <a href={`/q/${slug}`} target="_blank" rel="noreferrer">
            <Button size="sm" variant="outline">
              <Eye className="mr-1.5 h-4 w-4" /> Preview
            </Button>
          </a>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard?.writeText(publicUrl);
              toast.success("Link copiado");
            }}
          >
            <ExternalLink className="mr-1.5 h-4 w-4" /> Compartilhar
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await status({ data: { id: quizId, status: published ? "draft" : "published" } });
              toast.success("Status atualizado");
              queryClient.invalidateQueries({ queryKey: ["quiz", quizId] });
            }}
          >
            {published ? "Despublicar" : "Publicar"}
          </Button>
          <Button size="sm" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link to="/quizzes" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Voltar para formulários
        </Link>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
            published ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
          )}
        >
          {published ? "Publicado" : "Rascunho"}
        </span>
      </div>

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-4 py-2 text-sm font-medium",
              tab === key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "analytics" && <FormAnalyticsPanel formId={quizId} />}
      {tab === "leads" && <FormLeadsPanel formId={quizId} />}
      {tab === "aparencia" && (
        <QuizAppearancePanel
          theme={theme}
          onChange={(patch) => {
            setTheme((prev) => ({ ...prev, ...patch }));
            markDirty();
          }}
          sampleQuestion={sampleQuestion}
          sampleTotal={Math.max(1, questions.length)}
        />
      )}

      {tab === "editor" && (
        <div className="grid gap-4 lg:h-[calc(100dvh-15rem)] lg:min-h-[540px] lg:grid-cols-[280px_minmax(0,1fr)_320px]">
          <div className="card-soft min-h-0 overflow-hidden p-3 lg:flex lg:flex-col">
            <StructurePanel
              questions={questions}
              selected={selected}
              onSelect={setSelected}
              onMove={move}
              onReorder={reorder}
              onDuplicate={duplicate}
              onDelete={remove}
              onAdd={addQuestion}
            />
          </div>

          <div className="card-soft min-h-0 overflow-hidden p-4">
            <BuilderCanvas
              theme={theme}
              question={current}
              index={selected}
              total={Math.max(1, questions.length)}
              device={device}
              onDeviceChange={setDevice}
            />
          </div>

          <div className="card-soft min-h-0 overflow-hidden p-4 lg:flex lg:flex-col">
            <QuestionProperties
              question={current}
              onChange={(patch) => patchQuestion(selected, patch)}
              onDelete={() => remove(selected)}
              onDuplicate={() => duplicate(selected)}
            />
          </div>
        </div>
      )}

      {tab === "config" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card-soft space-y-3 p-4">
            <p className="text-sm font-semibold">Informações</p>
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  markDirty();
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  markDirty();
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Slug público</Label>
              <Input
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                  markDirty();
                }}
              />
              <div className="flex items-center gap-2">
                <p className="truncate text-xs text-muted-foreground">/q/{slug}</p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    navigator.clipboard?.writeText(publicUrl);
                    toast.success("Link copiado");
                  }}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" /> Copiar link
                </Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Mensagem de agradecimento</Label>
              <Textarea
                rows={2}
                value={thankYou}
                onChange={(e) => {
                  setThankYou(e.target.value);
                  markDirty();
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">{data?.submissions ?? 0} respostas recebidas</p>
          </div>

          <div className="card-soft space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">📅 Agendamento no final</p>
              <Switch
                checked={scheduling.enabled}
                onCheckedChange={(v) => {
                  setScheduling((s) => ({ ...s, enabled: v }));
                  markDirty();
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">Ao concluir o formulário, o lead escolhe data e horário na agenda selecionada.</p>
            {scheduling.enabled && (
              <>
                <div className="space-y-1.5">
                  <Label>Agenda</Label>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={scheduling.calendarId}
                    onChange={(e) => {
                      setScheduling((s) => ({ ...s, calendarId: e.target.value }));
                      markDirty();
                    }}
                  >
                    <option value="">Selecione uma agenda</option>
                    {(calendars ?? []).map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {c.duration_minutes} min
                      </option>
                    ))}
                  </select>
                  {!calendars?.length && <p className="text-xs text-muted-foreground">Nenhuma agenda criada ainda — crie uma em Calendário.</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Título da etapa</Label>
                  <Input
                    value={scheduling.title}
                    onChange={(e) => {
                      setScheduling((s) => ({ ...s, title: e.target.value }));
                      markDirty();
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Subtítulo</Label>
                  <Input
                    value={scheduling.subtitle}
                    onChange={(e) => {
                      setScheduling((s) => ({ ...s, subtitle: e.target.value }));
                      markDirty();
                    }}
                  />
                </div>
              </>
            )}
          </div>

          <div className="card-soft space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Regras de agendamento</p>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={scheduleRule.enabled}
                  onChange={(e) => {
                    setScheduleRule((r) => ({ ...r, enabled: e.target.checked }));
                    markDirty();
                  }}
                />
                Exigir pontuação mínima
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Quando desativado, todos os leads que chegam à etapa de agendamento podem agendar normalmente.
            </p>
            {scheduleRule.enabled && (
              <>
                <div className="space-y-1.5">
                  <Label>Pontuação mínima</Label>
                  <Input
                    type="number"
                    value={scheduleRule.minScore}
                    onChange={(e) => {
                      setScheduleRule((r) => ({ ...r, minScore: Number(e.target.value) || 0 }));
                      markDirty();
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Título para leads não qualificados</Label>
                  <Input
                    value={scheduleRule.blockedTitle}
                    onChange={(e) => {
                      setScheduleRule((r) => ({ ...r, blockedTitle: e.target.value }));
                      markDirty();
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Mensagem para leads que não podem agendar</Label>
                  <Textarea
                    rows={3}
                    value={scheduleRule.blockedMessage}
                    onChange={(e) => {
                      setScheduleRule((r) => ({ ...r, blockedMessage: e.target.value }));
                      markDirty();
                    }}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={scheduleRule.altEnabled}
                    onChange={(e) => {
                      setScheduleRule((r) => ({ ...r, altEnabled: e.target.checked }));
                      markDirty();
                    }}
                  />
                  Exibir botão alternativo para leads bloqueados
                </label>
                {scheduleRule.altEnabled && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Texto do botão</Label>
                      <Input
                        value={scheduleRule.altLabel}
                        onChange={(e) => {
                          setScheduleRule((r) => ({ ...r, altLabel: e.target.value }));
                          markDirty();
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Destino (URL ou WhatsApp)</Label>
                      <Input
                        placeholder="https://wa.me/5511999999999"
                        value={scheduleRule.altUrl}
                        onChange={(e) => {
                          setScheduleRule((r) => ({ ...r, altUrl: e.target.value }));
                          markDirty();
                        }}
                      />
                    </div>
                  </>
                )}
              </>
            )}
            <div className="space-y-1.5">
              <Label>Mensagem de obrigado após agendar</Label>
              <Textarea
                rows={2}
                value={scheduleRule.thankYouScheduled}
                onChange={(e) => {
                  setScheduleRule((r) => ({ ...r, thankYouScheduled: e.target.value }));
                  markDirty();
                }}
              />
            </div>
          </div>

          <div className="card-soft space-y-3 p-4">
            <p className="text-sm font-semibold">📊 Rastreamento</p>
            <div className="space-y-1.5">
              <Label>Segmento do funil</Label>
              <Input
                list="segment-options"
                value={segment}
                placeholder="Ex.: Estética, Imobiliária"
                onChange={(e) => {
                  setSegment(e.target.value);
                  markDirty();
                }}
              />
              <datalist id="segment-options">
                {(segments ?? []).map((s: any) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label>Meta Pixel</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={pixelMode}
                onChange={(e) => {
                  setPixelMode(e.target.value as "global" | "custom");
                  markDirty();
                }}
              >
                <option value="global">Usar Pixel global (Integrações)</option>
                <option value="custom">Usar Pixel específico deste funil</option>
              </select>
            </div>
            {pixelMode === "custom" && (
              <div className="space-y-1.5">
                <Label>ID do Pixel</Label>
                <Input
                  value={pixelId}
                  onChange={(e) => {
                    setPixelId(e.target.value.replace(/\D/g, ""));
                    markDirty();
                  }}
                  placeholder="123456789012345"
                />
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              UTMs (source, medium, campaign, content, term) e fbclid são capturados automaticamente. O evento Lead é disparado apenas após o
              envio bem-sucedido, com event_id único para deduplicação com a Conversions API.
            </p>
          </div>

          <div className="card-soft space-y-3 p-4 lg:col-span-2">
            <p className="text-sm font-semibold">🏆 Classificação por pontuação</p>
            {ranges.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma faixa criada. Adicione a primeira abaixo.</p>}
            {ranges.map((r, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg border border-border p-2">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6"][i % 4] }}
                />
                <Input
                  placeholder="Nome da faixa"
                  value={r.label}
                  onChange={(e) => {
                    setRanges(ranges.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)));
                    markDirty();
                  }}
                />
                <Input
                  className="w-20"
                  type="number"
                  aria-label="Mínimo"
                  value={r.min}
                  onChange={(e) => {
                    setRanges(ranges.map((x, j) => (j === i ? { ...x, min: Number(e.target.value) } : x)));
                    markDirty();
                  }}
                />
                <span className="text-xs text-muted-foreground">até</span>
                <Input
                  className="w-20"
                  type="number"
                  aria-label="Máximo"
                  value={r.max}
                  onChange={(e) => {
                    setRanges(ranges.map((x, j) => (j === i ? { ...x, max: Number(e.target.value) } : x)));
                    markDirty();
                  }}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shrink-0"
                  aria-label="Excluir faixa"
                  onClick={() => {
                    setRanges(ranges.filter((_, j) => j !== i));
                    markDirty();
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setRanges([...ranges, { label: "", min: 0, max: 0 }]);
                markDirty();
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Nova faixa
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
