import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, ExternalLink, GripVertical, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { getQuiz, saveQuiz, setQuizStatus, listSegments } from "@/lib/quiz.functions";
import { FormAnalyticsPanel } from "@/components/form-analytics-panel";
import { FormLeadsPanel } from "@/components/form-leads-panel";
import { listCalendars } from "@/lib/scheduling.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { RichTextEditor } from "@/components/rich-text-editor";
import { displayHtml, htmlToText } from "@/lib/rich-text";

export const Route = createFileRoute("/_authenticated/quizzes/$quizId")({
  head: () => ({
    meta: [
      { title: "Editor de formulário — LeadFlow" },
      { name: "description", content: "Monte perguntas, opções com pontuação, saltos condicionais e o desfecho final do formulário." },
      { property: "og:title", content: "Editor de formulário" },
      { property: "og:description", content: "Perguntas, lógica condicional e desfecho com agendamento ou mensagem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuizEditor,
});

type Outcome = { type: "default" | "schedule" | "message"; calendarId?: string | null; messageHtml?: string; messageTitle?: string };
type Option = { label: string; value: string; score: number; position: number };
type Question = {
  key: string;
  type: string;
  label: string;
  description?: string | null;
  placeholder?: string | null;
  field_key?: string | null;
  required: boolean;
  position: number;
  config: Record<string, unknown>;
  logic: Record<string, unknown>;
  options: Option[];
};

const TYPES = [
  { value: "single", label: "Escolha única" },
  { value: "multiple", label: "Múltipla escolha" },
  { value: "text", label: "Texto curto" },
  { value: "textarea", label: "Texto longo" },
  { value: "email", label: "E-mail" },
  { value: "phone", label: "WhatsApp" },
  { value: "number", label: "Número" },
  { value: "content", label: "Bloco de texto (sem resposta)" },
];

type Bullet = { icon: string; text: string };
const bulletsOf = (q: Question): Bullet[] => ((q.config?.["bullets"] as Bullet[] | undefined) ?? []);
const jumpsOf = (q: Question): Record<string, string> => ((q.config?.["jumps"] as Record<string, string> | undefined) ?? {});
const outcomesOf = (q: Question): Record<string, Outcome> => ((q.config?.["outcomes"] as Record<string, Outcome> | undefined) ?? {});

const newKey = () => `q_${Math.random().toString(36).slice(2, 10)}`;

const FIELD_KEYS = ["", "name", "email", "whatsapp", "company", "instagram"];

const META_EVENTS = [
  { key: "PageView", label: "PageView (página pública aberta)" },
  { key: "ViewContent", label: "ViewContent (conteúdo visualizado)" },
  { key: "Lead", label: "Lead (formulário concluído com sucesso)" },
  { key: "Contact", label: "Contact (clique em contato/WhatsApp)" },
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
  const [questions, setQuestions] = useState<Question[]>([]);
  const [tab, setTab] = useState<"editor" | "analytics" | "leads">("editor");
  const [segment, setSegment] = useState("");
  const [pixelMode, setPixelMode] = useState<"global" | "custom">("global");
  const [pixelId, setPixelId] = useState("");
  const [tracking, setTracking] = useState<{ enabled: boolean; events: Record<string, boolean> }>({
    enabled: false,
    events: { PageView: true, ViewContent: true, Lead: true, Contact: false },
  });
  const [scheduling, setScheduling] = useState<{ enabled: boolean; calendarId: string; title: string; subtitle: string }>({
    enabled: false,
    calendarId: "",
    title: "Escolha uma data e horário",
    subtitle: "Selecione o melhor momento para a sua reunião.",
  });

  const fetchSegments = useServerFn(listSegments);
  const { data: segments } = useQuery({ queryKey: ["segments"], queryFn: () => fetchSegments() });
  const fetchCalendars = useServerFn(listCalendars);
  const { data: calendars } = useQuery({ queryKey: ["calendars"], queryFn: () => fetchCalendars() });

  useEffect(() => {
    if (!data) return;
    setName(data.quiz.name);
    setDescription(data.quiz.description ?? "");
    setSlug(data.quiz.slug);
    const settings = (data.quiz.settings ?? {}) as Record<string, any>;
    setThankYou(settings["thankYou"] ?? "Obrigado! Em breve entraremos em contato.");
    const sch = settings["scheduling"] ?? {};
    setScheduling({
      enabled: Boolean(sch.enabled),
      calendarId: sch.calendarId ?? "",
      title: sch.title ?? "Escolha uma data e horário",
      subtitle: sch.subtitle ?? "Selecione o melhor momento para a sua reunião.",
    });
    const trk = settings["tracking"]?.meta ?? {};
    setTracking({
      enabled: Boolean(trk.enabled),
      events: { PageView: true, ViewContent: true, Lead: true, Contact: false, ...(trk.events ?? {}) },
    });
    setSegment(((data.quiz as any).segment as string) ?? "");
    setPixelMode((((data.quiz as any).pixel_mode as string) === "custom" ? "custom" : "global"));
    setPixelId(((data.quiz as any).pixel_id as string) ?? "");
    setRanges((data.quiz.score_ranges as { label: string; min: number; max: number }[]) ?? []);
    setQuestions(
      data.questions.map((q, i) => {
        const config = (q.config ?? {}) as Record<string, unknown>;
        return {
          key: (config["key"] as string) || newKey(),
          type: q.type,
          label: q.label ?? "",
          description: q.description,
          placeholder: q.placeholder,
          field_key: q.field_key,
          required: q.required ?? false,
          position: i,
          config,
          logic: (q.logic ?? { conditions: [], mode: "all" }) as Record<string, unknown>,
          options: (q.options ?? []).map((o, j) => ({ label: o.label, value: o.value ?? o.label, score: o.score ?? 0, position: j })),
        };
      }),
    );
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
            scheduling: {
              enabled: scheduling.enabled && Boolean(scheduling.calendarId),
              calendarId: scheduling.calendarId || null,
              title: scheduling.title,
              subtitle: scheduling.subtitle,
            },
            tracking: { meta: { enabled: tracking.enabled, events: tracking.events } },
          },
          segment: segment || null,
          pixelMode,
          pixelId: pixelId || null,
          scoreRanges: ranges,
          questions: questions.map(({ key, ...q }, i) => ({
            ...q,
            position: i,
            config: { ...q.config, key },
            options: q.options.map((o, j) => ({ ...o, value: o.value || o.label, position: j })),
          })),
        },
      }),
    onSuccess: () => {
      toast.success("Formulário salvo");
      queryClient.invalidateQueries({ queryKey: ["quiz", quizId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const patchQuestion = (index: number, patch: Partial<Question>) =>
    setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, ...patch } : q)));

  const patchJump = (index: number, optionValue: string, target: string) => {
    const q = questions[index]!;
    patchQuestion(index, { config: { ...q.config, jumps: { ...jumpsOf(q), [optionValue]: target } } });
  };

  const patchOutcome = (index: number, optionValue: string, patch: Partial<Outcome>) => {
    const q = questions[index]!;
    const current = outcomesOf(q)[optionValue] ?? { type: "default" };
    patchQuestion(index, {
      config: { ...q.config, outcomes: { ...outcomesOf(q), [optionValue]: { ...current, ...patch } } },
    });
  };

  const move = (index: number, dir: -1 | 1) =>
    setQuestions((qs) => {
      const next = [...qs];
      const target = index + dir;
      if (target < 0 || target >= next.length) return qs;
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });

  return (
    <AppShell
      title={isLoading ? "Carregando…" : name}
      subtitle="Perguntas, pontuação, lógica condicional e desfecho final."
      actions={
        <>
          <a href={`/q/${slug}`} target="_blank" rel="noreferrer">
            <Button size="sm" variant="outline"><ExternalLink className="mr-1.5 h-4 w-4" /> Ver página</Button>
          </a>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await status({ data: { id: quizId, status: data?.quiz.status === "published" ? "draft" : "published" } });
              toast.success("Status atualizado");
              queryClient.invalidateQueries({ queryKey: ["quiz", quizId] });
            }}
          >
            {data?.quiz.status === "published" ? "Despublicar" : "Publicar"}
          </Button>
          <Button size="sm" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>Salvar</Button>
        </>
      }
    >
      <Link to="/quizzes" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Voltar para formulários
      </Link>

      <div className="mb-5 flex gap-1 border-b border-border">
        {([["editor", "Editor"], ["analytics", "Analytics"], ["leads", "Leads"]] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium",
              tab === key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "analytics" && <FormAnalyticsPanel formId={quizId} />}
      {tab === "leads" && <FormLeadsPanel formId={quizId} />}

      <div className={cn("grid gap-6 lg:grid-cols-3", tab !== "editor" && "hidden")}>
        <div className="space-y-4 lg:col-span-2">
          {questions.map((q, index) => (
            <div key={q.key} className="card-soft p-4">
              <div className="flex items-center gap-2">
                <GripVertical className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">
                  {q.type === "content" ? "Bloco de texto" : "Pergunta"} {index + 1}
                </span>
                <div className="ml-auto flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => move(index, -1)}>↑</Button>
                  <Button size="sm" variant="ghost" onClick={() => move(index, 1)}>↓</Button>
                  <Button size="sm" variant="ghost" onClick={() => setQuestions((qs) => qs.filter((_, i) => i !== index))}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{q.type === "content" ? "Título" : "Enunciado"}</Label>
                  <RichTextEditor
                    value={displayHtml(q.config?.["labelHtml"] as string, q.label)}
                    placeholder={q.type === "content" ? "Tenha uma estratégia que vende todos os dias" : "Enunciado da pergunta"}
                    minHeight={70}
                    onChange={(html) => patchQuestion(index, { label: htmlToText(html), config: { ...q.config, labelHtml: html } })}
                  />
                  <p className="text-xs text-muted-foreground">Selecione um trecho para aplicar negrito, cor, tamanho e mais.</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Tipo</Label>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={q.type}
                    onChange={(e) => patchQuestion(index, { type: e.target.value })}
                  >
                    {TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                {q.type !== "content" && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Mapear para campo do lead</Label>
                      <select
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={q.field_key ?? ""}
                        onChange={(e) => patchQuestion(index, { field_key: e.target.value || null })}
                      >
                        {FIELD_KEYS.map((f) => (
                          <option key={f} value={f}>{f === "" ? "Nenhum" : f}</option>
                        ))}
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={q.required} onChange={(e) => patchQuestion(index, { required: e.target.checked })} />
                      Obrigatória
                    </label>
                  </>
                )}
              </div>

              {q.type === "content" && (
                <div className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Texto de apoio</Label>
                    <RichTextEditor
                      value={displayHtml(q.config?.["descriptionHtml"] as string, q.description)}
                      placeholder="Parágrafo opcional exibido abaixo do título"
                      onChange={(html) => patchQuestion(index, { description: htmlToText(html), config: { ...q.config, descriptionHtml: html } })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Itens da lista</Label>
                    {bulletsOf(q).map((b, bi) => (
                      <div key={bi} className="flex gap-2">
                        <Input
                          className="w-16 text-center"
                          value={b.icon}
                          placeholder="🎯"
                          onChange={(e) =>
                            patchQuestion(index, {
                              config: { ...q.config, bullets: bulletsOf(q).map((x, i) => (i === bi ? { ...x, icon: e.target.value } : x)) },
                            })
                          }
                        />
                        <Input
                          className="flex-1"
                          value={b.text}
                          placeholder="Item da lista"
                          onChange={(e) =>
                            patchQuestion(index, {
                              config: { ...q.config, bullets: bulletsOf(q).map((x, i) => (i === bi ? { ...x, text: e.target.value } : x)) },
                            })
                          }
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => patchQuestion(index, { config: { ...q.config, bullets: bulletsOf(q).filter((_, i) => i !== bi) } })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => patchQuestion(index, { config: { ...q.config, bullets: [...bulletsOf(q), { icon: "•", text: "" }] } })}
                    >
                      <Plus className="mr-1.5 h-4 w-4" /> Adicionar item
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Observação final</Label>
                    <RichTextEditor
                      value={displayHtml(q.config?.["footnoteHtml"] as string, q.config?.["footnote"] as string)}
                      placeholder="→ Observação exibida ao final do bloco."
                      minHeight={60}
                      onChange={(html) => patchQuestion(index, { config: { ...q.config, footnote: htmlToText(html), footnoteHtml: html } })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Texto do botão</Label>
                    <Input
                      value={(q.config?.["ctaLabel"] as string) ?? ""}
                      placeholder="Continuar"
                      onChange={(e) => patchQuestion(index, { config: { ...q.config, ctaLabel: e.target.value } })}
                    />
                  </div>
                </div>
              )}

              {(q.type === "single" || q.type === "multiple") && (
                <div className="mt-4 space-y-3">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">Opções, pontuação e destino</Label>
                  {q.options.map((o, oi) => {
                    const value = o.value || o.label;
                    const outcome = outcomesOf(q)[value] ?? { type: "default" as const };
                    return (
                      <div key={oi} className="rounded-lg border border-border p-3">
                        <div className="flex gap-2">
                          <Input
                            className="flex-1"
                            value={o.label}
                            placeholder="Texto da opção"
                            onChange={(e) =>
                              patchQuestion(index, {
                                options: q.options.map((x, i) => (i === oi ? { ...x, label: e.target.value, value: e.target.value } : x)),
                              })
                            }
                          />
                          <Input
                            className="w-20"
                            type="number"
                            value={o.score}
                            onChange={(e) =>
                              patchQuestion(index, {
                                options: q.options.map((x, i) => (i === oi ? { ...x, score: Number(e.target.value) } : x)),
                              })
                            }
                          />
                          <Button size="sm" variant="ghost" onClick={() => patchQuestion(index, { options: q.options.filter((_, i) => i !== oi) })}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>

                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">Se escolher esta opção, ir para</Label>
                            <select
                              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                              value={jumpsOf(q)[value] ?? "next"}
                              onChange={(e) => patchJump(index, value, e.target.value)}
                            >
                              <option value="next">Próxima pergunta</option>
                              {questions.map((target, ti) =>
                                ti === index ? null : (
                                  <option key={target.key} value={target.key}>
                                    {ti + 1}. {target.label?.slice(0, 40) || "(sem título)"}
                                  </option>
                                ),
                              )}
                              <option value="finish">Finalizar formulário</option>
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">Desfecho ao finalizar</Label>
                            <select
                              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                              value={outcome.type}
                              onChange={(e) => patchOutcome(index, value, { type: e.target.value as Outcome["type"] })}
                            >
                              <option value="default">Padrão do formulário</option>
                              <option value="schedule">Liberar calendário de agendamento</option>
                              <option value="message">Mostrar mensagem personalizada</option>
                            </select>
                          </div>
                        </div>

                        {outcome.type === "schedule" && (
                          <div className="mt-3 space-y-1.5">
                            <Label className="text-xs text-muted-foreground">Agenda liberada</Label>
                            <select
                              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                              value={outcome.calendarId ?? ""}
                              onChange={(e) => patchOutcome(index, value, { calendarId: e.target.value || null })}
                            >
                              <option value="">Usar a agenda padrão do formulário</option>
                              {(calendars ?? []).map((c: any) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} · {c.duration_minutes} min
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {outcome.type === "message" && (
                          <div className="mt-3 space-y-2">
                            <Input
                              value={outcome.messageTitle ?? ""}
                              placeholder="Título da mensagem final"
                              onChange={(e) => patchOutcome(index, value, { messageTitle: e.target.value })}
                            />
                            <RichTextEditor
                              value={outcome.messageHtml ?? ""}
                              placeholder="Mensagem exibida para quem escolher esta opção."
                              minHeight={70}
                              onChange={(html) => patchOutcome(index, value, { messageHtml: html })}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      patchQuestion(index, { options: [...q.options, { label: "", value: "", score: 0, position: q.options.length }] })
                    }
                  >
                    <Plus className="mr-1.5 h-4 w-4" /> Adicionar opção
                  </Button>
                </div>
              )}
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setQuestions((qs) => [
                  ...qs,
                  { key: newKey(), type: "single", label: "", required: true, position: qs.length, config: {}, logic: { conditions: [], mode: "all" }, options: [] },
                ])
              }
            >
              <Plus className="mr-1.5 h-4 w-4" /> Nova pergunta
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                setQuestions((qs) => [
                  ...qs,
                  {
                    key: newKey(),
                    type: "content",
                    label: "",
                    description: "",
                    required: false,
                    position: qs.length,
                    config: { bullets: [], footnote: "", ctaLabel: "Continuar" },
                    logic: { conditions: [], mode: "all" },
                    options: [],
                  },
                ])
              }
            >
              <Plus className="mr-1.5 h-4 w-4" /> Novo bloco de texto
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card-soft space-y-3 p-4">
            <p className="text-sm font-semibold">Configurações</p>
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Slug público</Label>
              <Input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} />
              <p className="text-xs text-muted-foreground">/q/{slug}</p>
            </div>
            <div className="space-y-1.5">
              <Label>Mensagem de agradecimento</Label>
              <Textarea rows={2} value={thankYou} onChange={(e) => setThankYou(e.target.value)} />
            </div>
            <p className="text-xs text-muted-foreground">{data?.submissions ?? 0} respostas recebidas</p>
          </div>

          <div className="card-soft space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Agendamento no final</p>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={scheduling.enabled}
                  onChange={(e) => setScheduling((s) => ({ ...s, enabled: e.target.checked }))}
                />
                Ativar
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Agenda padrão usada quando a opção escolhida liberar o calendário.
            </p>
            {scheduling.enabled && (
              <>
                <div className="space-y-1.5">
                  <Label>Agenda</Label>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={scheduling.calendarId}
                    onChange={(e) => setScheduling((s) => ({ ...s, calendarId: e.target.value }))}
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
                  <Input value={scheduling.title} onChange={(e) => setScheduling((s) => ({ ...s, title: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Subtítulo</Label>
                  <Input value={scheduling.subtitle} onChange={(e) => setScheduling((s) => ({ ...s, subtitle: e.target.value }))} />
                </div>
              </>
            )}
          </div>

          <div className="card-soft space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Tracking e conversões</p>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={tracking.enabled} onChange={(e) => setTracking((t) => ({ ...t, enabled: e.target.checked }))} />
                Ativar Meta Ads
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Usa a conexão configurada em Configurações → Integrações → Meta Ads. Sem ativar aqui, nenhum Pixel é carregado nesta página pública.
            </p>
            {tracking.enabled && (
              <div className="space-y-2">
                {META_EVENTS.map((e) => (
                  <label key={e.key} className="flex items-start gap-2 text-xs">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={Boolean(tracking.events[e.key])}
                      onChange={(ev) => setTracking((t) => ({ ...t, events: { ...t.events, [e.key]: ev.target.checked } }))}
                    />
                    {e.label}
                  </label>
                ))}
                <div className="space-y-1.5 pt-1">
                  <Label>Pixel utilizado</Label>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={pixelMode}
                    onChange={(e) => setPixelMode(e.target.value as "global" | "custom")}
                  >
                    <option value="global">Integração Meta Ads principal</option>
                    <option value="custom">Pixel específico deste formulário</option>
                  </select>
                </div>
                {pixelMode === "custom" && (
                  <div className="space-y-1.5">
                    <Label>ID do Pixel</Label>
                    <Input value={pixelId} onChange={(e) => setPixelId(e.target.value.replace(/\D/g, ""))} placeholder="123456789012345" />
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  O evento Lead só é disparado após o lead ser criado com sucesso, com event_id único (deduplicação Pixel + Conversions API).
                </p>
              </div>
            )}
            <div className="space-y-1.5 pt-1">
              <Label>Segmento do funil</Label>
              <Input list="segment-options" value={segment} placeholder="Ex.: Estética, Imobiliária" onChange={(e) => setSegment(e.target.value)} />
              <datalist id="segment-options">
                {(segments ?? []).map((s: any) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="card-soft space-y-3 p-4">
            <p className="text-sm font-semibold">Faixas de classificação</p>
            {ranges.map((r, i) => (
              <div key={i} className="flex gap-2">
                <Input value={r.label} onChange={(e) => setRanges(ranges.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <Input className="w-20" type="number" value={r.min} onChange={(e) => setRanges(ranges.map((x, j) => (j === i ? { ...x, min: Number(e.target.value) } : x)))} />
                <Input className="w-20" type="number" value={r.max} onChange={(e) => setRanges(ranges.map((x, j) => (j === i ? { ...x, max: Number(e.target.value) } : x)))} />
                <Button size="sm" variant="ghost" onClick={() => setRanges(ranges.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setRanges([...ranges, { label: "", min: 0, max: 0 }])}>
              <Plus className="mr-1.5 h-4 w-4" /> Nova faixa
            </Button>
            <p className="text-xs text-muted-foreground">Leads classificados como "quente" entram no funil já qualificados.</p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
