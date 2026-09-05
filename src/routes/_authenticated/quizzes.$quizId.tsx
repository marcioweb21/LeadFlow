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
import { QuizAppearancePanel } from "@/components/quiz/appearance-panel";
import { DEFAULT_QUIZ_THEME, readQuizTheme, type QuizTheme } from "@/lib/quiz-theme";

export const Route = createFileRoute("/_authenticated/quizzes/$quizId")({
  head: () => ({
    meta: [
      { title: "Editor de quiz — Operação Comercial" },
      { name: "description", content: "Monte perguntas, opções com pontuação e faixas de classificação do seu quiz de qualificação." },
      { property: "og:title", content: "Editor de quiz" },
      { property: "og:description", content: "Perguntas, pontuação e classificação automática." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuizEditor,
});

type Option = { label: string; value: string; score: number; position: number };
type Question = {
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


const FIELD_KEYS = ["", "name", "email", "whatsapp", "company", "instagram"];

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
  const [tab, setTab] = useState<"editor" | "aparencia" | "analytics" | "leads">("editor");
  const [theme, setTheme] = useState<QuizTheme>(DEFAULT_QUIZ_THEME);
  const [segment, setSegment] = useState("");
  const [pixelMode, setPixelMode] = useState<"global" | "custom">("global");
  const [pixelId, setPixelId] = useState("");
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

  useEffect(() => {
    if (!data) return;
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
    setPixelMode((((data.quiz as any).pixel_mode as string) === "custom" ? "custom" : "global"));
    setPixelId(((data.quiz as any).pixel_id as string) ?? "");
    setRanges((data.quiz.score_ranges as { label: string; min: number; max: number }[]) ?? []);
    setQuestions(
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
      toast.success("Quiz salvo");
      queryClient.invalidateQueries({ queryKey: ["quiz", quizId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const patchQuestion = (index: number, patch: Partial<Question>) =>
    setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, ...patch } : q)));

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
      subtitle="Perguntas, pontuação e classificação automática de leads."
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
        <ArrowLeft className="h-4 w-4" /> Voltar para quizzes
      </Link>

      <div className="mb-5 flex gap-1 border-b border-border">
        {([["editor", "Editor"], ["aparencia", "Aparência"], ["analytics", "Analytics"], ["leads", "Leads"]] as const).map(([key, label]) => (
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
      {tab === "aparencia" && (
        <QuizAppearancePanel
          theme={theme}
          onChange={(patch) => setTheme((prev) => ({ ...prev, ...patch }))}
          sampleQuestion={htmlToText((questions[0]?.config?.["labelHtml"] as string) ?? "") || questions[0]?.label}
          sampleTotal={Math.max(1, questions.length)}
        />
      )}

      <div className={cn("grid gap-6 lg:grid-cols-3", tab !== "editor" && "hidden")}>
        <div className="space-y-4 lg:col-span-2">
          {questions.map((q, index) => (
            <div key={index} className="card-soft p-4">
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
                    placeholder={q.type === "content" ? "Tenha uma estratégia que vende 50 iPhones por mês" : "Enunciado da pergunta"}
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
                          placeholder="Leads interessados em iPhone"
                          onChange={(e) =>
                            patchQuestion(index, {
                              config: { ...q.config, bullets: bulletsOf(q).map((x, i) => (i === bi ? { ...x, text: e.target.value } : x)) },
                            })
                          }
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            patchQuestion(index, { config: { ...q.config, bullets: bulletsOf(q).filter((_, i) => i !== bi) } })
                          }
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
                      placeholder="→ Exclusivo para lojas dispostas a investir pelo menos R$ 1.500,00 em anúncios."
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
                <div className="mt-4 space-y-2">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">Opções e pontuação</Label>
                  {q.options.map((o, oi) => (
                    <div key={oi} className="flex gap-2">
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
                        className="w-24"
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
                  ))}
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
                  { type: "single", label: "", required: true, position: qs.length, config: {}, logic: { conditions: [], mode: "all" }, options: [] },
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
              Ao concluir o quiz, o lead escolhe data e horário na agenda selecionada.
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
                  {!calendars?.length && (
                    <p className="text-xs text-muted-foreground">
                      Nenhuma agenda criada ainda — crie uma em Calendário.
                    </p>
                  )}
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
              <p className="text-sm font-semibold">Regras de agendamento</p>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={scheduleRule.enabled}
                  onChange={(e) => setScheduleRule((r) => ({ ...r, enabled: e.target.checked }))}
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
                    onChange={(e) => setScheduleRule((r) => ({ ...r, minScore: Number(e.target.value) || 0 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    O lead poderá agendar somente se atingir esta pontuação ou uma pontuação superior.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Título para leads não qualificados</Label>
                  <Input
                    value={scheduleRule.blockedTitle}
                    onChange={(e) => setScheduleRule((r) => ({ ...r, blockedTitle: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Mensagem para leads que não podem agendar</Label>
                  <Textarea
                    rows={3}
                    value={scheduleRule.blockedMessage}
                    onChange={(e) => setScheduleRule((r) => ({ ...r, blockedMessage: e.target.value }))}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={scheduleRule.altEnabled}
                    onChange={(e) => setScheduleRule((r) => ({ ...r, altEnabled: e.target.checked }))}
                  />
                  Exibir botão alternativo para leads bloqueados
                </label>
                {scheduleRule.altEnabled && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Texto do botão</Label>
                      <Input
                        value={scheduleRule.altLabel}
                        onChange={(e) => setScheduleRule((r) => ({ ...r, altLabel: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Destino (URL ou WhatsApp)</Label>
                      <Input
                        placeholder="https://wa.me/5511999999999"
                        value={scheduleRule.altUrl}
                        onChange={(e) => setScheduleRule((r) => ({ ...r, altUrl: e.target.value }))}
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
                onChange={(e) => setScheduleRule((r) => ({ ...r, thankYouScheduled: e.target.value }))}
              />
            </div>
          </div>


          <div className="card-soft space-y-3 p-4">
            <p className="text-sm font-semibold">Rastreamento</p>
            <div className="space-y-1.5">
              <Label>Segmento do funil</Label>
              <Input list="segment-options" value={segment} placeholder="Ex.: Estética, Imobiliária" onChange={(e) => setSegment(e.target.value)} />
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
                onChange={(e) => setPixelMode(e.target.value as "global" | "custom")}
              >
                <option value="global">Usar Pixel global (Integrações)</option>
                <option value="custom">Usar Pixel específico deste funil</option>
              </select>
            </div>
            {pixelMode === "custom" && (
              <div className="space-y-1.5">
                <Label>ID do Pixel</Label>
                <Input value={pixelId} onChange={(e) => setPixelId(e.target.value.replace(/\D/g, ""))} placeholder="123456789012345" />
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              O evento Lead é disparado apenas após o envio bem-sucedido, com event_id único para deduplicação com a Conversions API.
            </p>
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
            <p className={cn("text-xs text-muted-foreground")}>
              Leads classificados como "quente" entram no funil já qualificados.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
