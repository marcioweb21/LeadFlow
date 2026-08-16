import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Copy,
  GitBranch,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Square,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { STAGE_DOT } from "@/lib/pipeline-config";
import {
  listPipelines,
  savePipeline,
  deletePipeline,
  duplicatePipeline,
  saveStage,
  duplicateStage,
  deleteStage,
  reorderStages,
  saveStageAutomation,
  movePipelineLead,
  controlLeadAutomation,
  searchPipelineLeads,
  addLeadToStage,
} from "@/lib/pipelines.functions";
import {
  DEFAULT_STAGE_AUTOMATION,
  DELAY_PRESETS,
  STAGE_VARIABLES,
  STEP_CATALOG,
  ENTRY_RULES,
  defaultStep,
  describeStep,
  humanDelay,
  type StageAction,
  type StageAutomation,
  type StageStep,
} from "@/lib/pipelines/stage-flow";

export const Route = createFileRoute("/_authenticated/funis")({
  head: () => ({
    meta: [
      { title: "Funis de follow-up — LeadFlow" },
      { name: "description", content: "Crie funis, etapas e sequências automáticas de follow-up por WhatsApp direto no CRM." },
      { property: "og:title", content: "Funis de follow-up configuráveis" },
      { property: "og:description", content: "Pipelines com automação por etapa: esperas, mensagens, condições e movimentações." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FunnelsPage,
});

const COLORS = ["slate", "sky", "cyan", "teal", "emerald", "green", "amber", "orange", "rose"];
type TabKey = "editor" | "kanban" | "config";

function FunnelsPage() {
  const queryClient = useQueryClient();
  const fetchPipelines = useServerFn(listPipelines);
  const doSavePipeline = useServerFn(savePipeline);
  const doDeletePipeline = useServerFn(deletePipeline);
  const doDuplicatePipeline = useServerFn(duplicatePipeline);
  const doSaveStage = useServerFn(saveStage);
  const doDuplicateStage = useServerFn(duplicateStage);
  const doDeleteStage = useServerFn(deleteStage);
  const doReorder = useServerFn(reorderStages);
  const doSaveAutomation = useServerFn(saveStageAutomation);
  const doMoveLead = useServerFn(movePipelineLead);
  const doControl = useServerFn(controlLeadAutomation);
  const doSearchLeads = useServerFn(searchPipelineLeads);
  const doAddLead = useServerFn(addLeadToStage);

  const pipelines = useQuery({ queryKey: ["pipelines-full"], queryFn: () => fetchPipelines({}) });
  const list = pipelines.data?.pipelines ?? [];

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("editor");
  const [openStageId, setOpenStageId] = useState<string | null>(null);
  const [addToStageId, setAddToStageId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId && list.length) setSelectedId(list[0]!.id);
  }, [list, selectedId]);

  const pipeline = list.find((p) => p.id === selectedId) ?? null;
  const stages = pipeline?.stages ?? [];
  const openStage = stages.find((s) => s.id === openStageId) ?? null;

  /** Todas as etapas de todos os funis — permite puxar leads de um funil para outro. */
  const allGroups = useMemo(
    () => list.map((p: any) => ({ id: p.id, name: p.name, stages: (p.stages ?? []) as any[] })),
    [list],
  );

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["pipelines-full"] });
  const run = async (fn: Promise<unknown>, msg: string) => {
    try {
      await fn;
      toast.success(msg);
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <AppShell
      title="Funis de follow-up"
      subtitle="Crie funis, etapas e sequências automáticas — tudo configurável, sem código."
      actions={
        <Button
          size="sm"
          onClick={() =>
            run(
              doSavePipeline({ data: { name: `Novo funil ${list.length + 1}`, isActive: true, entryRules: ["manual"] } }),
              "Funil criado",
            )
          }
        >
          <Plus className="mr-1 h-4 w-4" /> Criar funil
        </Button>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        {/* Lista de funis */}
        <aside className="space-y-1">
          {list.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setSelectedId(p.id);
                setOpenStageId(null);
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm",
                p.id === selectedId ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted",
              )}
            >
              <GitBranch className="h-4 w-4 shrink-0" />
              <span className="truncate">{p.name}</span>
              {!p.is_active && <span className="ml-auto text-[10px] text-muted-foreground">off</span>}
            </button>
          ))}
          {!list.length && <p className="px-3 py-6 text-sm text-muted-foreground">Nenhum funil criado ainda.</p>}
        </aside>

        {/* Conteúdo */}
        <section className="min-w-0">
          {!pipeline ? (
            <EmptyState title="Selecione um funil" description="Crie um funil de follow-up para começar." />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 border-b pb-2">
                {(
                  [
                    { key: "editor", label: "Etapas e automações" },
                    { key: "kanban", label: "Kanban" },
                    { key: "config", label: "Configurações" },
                  ] as { key: TabKey; label: string }[]
                ).map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-sm",
                      tab === t.key ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
                <div className="ml-auto flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => run(doDuplicatePipeline({ data: { id: pipeline.id } }), "Funil duplicado")}>
                    <Copy className="mr-1 h-4 w-4" /> Duplicar
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => run(doDeletePipeline({ data: { id: pipeline.id } }).then(() => setSelectedId(null)), "Funil excluído")}
                  >
                    <Trash2 className="mr-1 h-4 w-4" /> Excluir
                  </Button>
                </div>
              </div>

              {tab === "config" && (
                <PipelineConfig
                  pipeline={pipeline}
                  onSave={(payload) => run(doSavePipeline({ data: { id: pipeline.id, ...payload } }), "Funil atualizado")}
                />
              )}

              {tab === "editor" && (
                <div className="space-y-3">
                  {stages.map((stage, index) => (
                    <div key={stage.id} className="card-soft p-3">
                      <div className="flex items-center gap-2">
                        <span className={cn("h-2.5 w-2.5 rounded-full", STAGE_DOT[stage.color] ?? "bg-slate-400")} />
                        <button className="text-sm font-medium hover:underline" onClick={() => setOpenStageId(stage.id)}>
                          {stage.name}
                        </button>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                          {stage.leads.length} leads
                        </span>
                        {stage.automationActive && (
                          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-600">automação ativa</span>
                        )}
                        {!stage.is_active && <span className="text-[11px] text-muted-foreground">etapa inativa</span>}
                        <div className="ml-auto flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={index === 0}
                            onClick={() => {
                              const ids = stages.map((s) => s.id);
                              const [moved] = ids.splice(index, 1);
                              ids.splice(index - 1, 0, moved!);
                              run(doReorder({ data: { ids } }), "Ordem atualizada");
                            }}
                          >
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={index === stages.length - 1}
                            onClick={() => {
                              const ids = stages.map((s) => s.id);
                              const [moved] = ids.splice(index, 1);
                              ids.splice(index + 1, 0, moved!);
                              run(doReorder({ data: { ids } }), "Ordem atualizada");
                            }}
                          >
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => run(doDuplicateStage({ data: { id: stage.id } }), "Etapa duplicada")}>
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => run(doDeleteStage({ data: { id: stage.id } }), "Etapa excluída")}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <ol className="mt-2 space-y-1 border-l pl-4 text-xs text-muted-foreground">
                        {(stage.automation?.steps ?? []).map((step: StageStep) => (
                          <li key={step.id}>
                            ↓ {describeStep(step, (id) => stages.find((s) => s.id === id)?.name ?? "etapa")}
                          </li>
                        ))}
                        {!(stage.automation?.steps ?? []).length && <li>Sem automação configurada</li>}
                      </ol>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      run(
                        doSaveStage({
                          data: { pipelineId: pipeline.id, name: `Etapa ${stages.length + 1}`, color: "slate", isActive: true },
                        }),
                        "Etapa criada",
                      )
                    }
                  >
                    <Plus className="mr-1 h-4 w-4" /> Adicionar etapa
                  </Button>
                </div>
              )}

              {tab === "kanban" && (
                <>
                <div className="mb-3 flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setAddToStageId(stages[0]?.id ?? null)} disabled={!stages.length}>
                    <UserPlus className="mr-1 h-4 w-4" /> Adicionar contato ao funil
                  </Button>
                  <span className="text-xs text-muted-foreground">Use para testar as automações com um contato real ou fictício.</span>
                </div>
                <div className="flex gap-4 overflow-x-auto pb-4">
                  {stages.map((stage) => (
                    <div
                      key={stage.id}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        const leadId = e.dataTransfer.getData("text/lead");
                        if (leadId) run(doMoveLead({ data: { leadId, stageId: stage.id } }), "Lead movido — automação da etapa iniciada");
                      }}
                      className="w-72 shrink-0 rounded-xl bg-muted/50 p-3"
                    >
                      <div className="mb-3 flex items-center gap-2">
                        <span className={cn("h-2 w-2 rounded-full", STAGE_DOT[stage.color] ?? "bg-slate-400")} />
                        <p className="text-sm font-medium">{stage.name}</p>
                        <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-xs tabular-nums">{stage.leads.length}</span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" title="Adicionar contato nesta etapa" onClick={() => setAddToStageId(stage.id)}>
                          <UserPlus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {stage.leads.map((lead: any) => (
                          <div
                            key={lead.id}
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData("text/lead", lead.id)}
                            className="card-soft cursor-grab p-3 active:cursor-grabbing"
                          >
                            <p className="truncate text-sm font-medium">{lead.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{lead.company ?? lead.whatsapp ?? "—"}</p>
                            <select
                              className="mt-2 h-7 w-full rounded-md border bg-background px-1 text-[11px]"
                              value=""
                              onChange={(e) => {
                                const stageId = e.target.value;
                                if (stageId) run(doMoveLead({ data: { leadId: lead.id, stageId } }), "Lead transferido — automação da nova etapa iniciada");
                              }}
                            >
                              <option value="">Puxar para outro funil / etapa…</option>
                              {allGroups.map((g) => (
                                <optgroup key={g.id} label={g.name}>
                                  {g.stages
                                    .filter((s: any) => s.id !== stage.id)
                                    .map((s: any) => (
                                      <option key={s.id} value={s.id}>
                                        {s.name}
                                      </option>
                                    ))}
                                </optgroup>
                              ))}
                            </select>
                            <div className="mt-2 flex gap-1">
                              <Button variant="ghost" size="icon" className="h-6 w-6" title="Pausar automações" onClick={() => run(doControl({ data: { leadId: lead.id, action: "pause" } }), "Automações pausadas")}>
                                <Pause className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-6 w-6" title="Retomar" onClick={() => run(doControl({ data: { leadId: lead.id, action: "resume" } }), "Automações retomadas")}>
                                <Play className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-6 w-6" title="Encerrar" onClick={() => run(doControl({ data: { leadId: lead.id, action: "cancel" } }), "Automações encerradas")}>
                                <Square className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-6 w-6" title="Reiniciar" onClick={() => run(doControl({ data: { leadId: lead.id, action: "restart" } }), "Automação reiniciada")}>
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                        {!stage.leads.length && <p className="py-4 text-center text-xs text-muted-foreground">Vazio</p>}
                      </div>
                    </div>
                  ))}
                </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {openStage && pipeline && (
        <StagePanel
          key={openStage.id}
          stage={openStage}
          stages={stages}
          groups={allGroups}
          onClose={() => setOpenStageId(null)}
          onSaveStage={(payload) => run(doSaveStage({ data: { id: openStage.id, pipelineId: pipeline.id, ...payload } }), "Etapa atualizada")}
          onSaveAutomation={(doc, active) =>
            run(
              doSaveAutomation({ data: { pipelineId: pipeline.id, stageId: openStage.id, doc: doc as never, isActive: active } }),
              "Automação da etapa salva",
            )
          }
        />
      )}

      {addToStageId && (
        <AddContactDialog
          groups={allGroups}
          stageId={addToStageId}
          onStageChange={setAddToStageId}
          onClose={() => setAddToStageId(null)}
          search={(term) => doSearchLeads({ data: { search: term } }) as any}
          onSubmit={(payload) =>
            run(
              doAddLead({ data: { stageId: addToStageId, ...payload } }).then(() => setAddToStageId(null)),
              "Contato adicionado ao funil — automação da etapa iniciada",
            )
          }
        />
      )}
    </AppShell>
  );
}

/* ---------------------------- configurações ---------------------------- */

function PipelineConfig({ pipeline, onSave }: { pipeline: any; onSave: (p: any) => void }) {
  const [name, setName] = useState(pipeline.name);
  const [description, setDescription] = useState(pipeline.description ?? "");
  const [isActive, setIsActive] = useState(pipeline.is_active ?? true);
  const [rules, setRules] = useState<string[]>((pipeline.entry_rules as string[]) ?? []);

  useEffect(() => {
    setName(pipeline.name);
    setDescription(pipeline.description ?? "");
    setIsActive(pipeline.is_active ?? true);
    setRules((pipeline.entry_rules as string[]) ?? []);
  }, [pipeline.id]);

  return (
    <div className="card-soft max-w-2xl space-y-4 p-4">
      <div className="space-y-1">
        <Label>Nome do funil</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label>Descrição</Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
      </div>
      <div className="flex items-center gap-2">
        <Switch checked={isActive} onCheckedChange={setIsActive} />
        <span className="text-sm">Funil ativo</span>
      </div>
      <div className="space-y-2">
        <Label>Regras de entrada</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {ENTRY_RULES.map((rule) => (
            <label key={rule.value} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={rules.includes(rule.value)}
                onChange={(e) => setRules((prev) => (e.target.checked ? [...prev, rule.value] : prev.filter((r) => r !== rule.value)))}
              />
              {rule.label}
            </label>
          ))}
        </div>
      </div>
      <Button size="sm" onClick={() => onSave({ name, description, isActive, entryRules: rules })}>
        <Save className="mr-1 h-4 w-4" /> Salvar funil
      </Button>
    </div>
  );
}

/* ------------------------- painel lateral da etapa --------------------- */

type StageGroup = { id: string; name: string; stages: any[] };

/** Select agrupado por funil — permite escolher etapas de qualquer pipeline. */
function StageSelect({
  groups,
  excludeId,
  value,
  onChange,
  className,
}: {
  groups: StageGroup[];
  excludeId?: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <select className={cn("h-9 w-full rounded-md border bg-background px-2 text-sm", className)} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Escolha a etapa</option>
      {groups.map((g) => (
        <optgroup key={g.id} label={g.name}>
          {g.stages
            .filter((s) => s.id !== excludeId)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

function StagePanel({
  stage,
  stages,
  groups,
  onClose,
  onSaveStage,
  onSaveAutomation,
}: {
  stage: any;
  stages: any[];
  groups: StageGroup[];
  onClose: () => void;
  onSaveStage: (p: { name: string; description: string | null; color: string; isActive: boolean }) => void;
  onSaveAutomation: (doc: StageAutomation, active: boolean) => void;
}) {
  const [name, setName] = useState(stage.name);
  const [description, setDescription] = useState(stage.description ?? "");
  const [color, setColor] = useState(stage.color ?? "slate");
  const [isActive, setIsActive] = useState(stage.is_active ?? true);
  const [doc, setDoc] = useState<StageAutomation>({
    ...DEFAULT_STAGE_AUTOMATION,
    ...(stage.automation ?? {}),
    steps: (stage.automation?.steps ?? []) as StageStep[],
    onReply: stage.automation?.onReply ?? DEFAULT_STAGE_AUTOMATION.onReply,
    onComplete: stage.automation?.onComplete ?? DEFAULT_STAGE_AUTOMATION.onComplete,
  });

  const others = useMemo(() => stages.filter((s) => s.id !== stage.id), [stages, stage.id]);
  const patchStep = (id: string, patch: Partial<StageStep>) =>
    setDoc((d) => ({ ...d, steps: d.steps.map((s) => (s.id === id ? ({ ...s, ...patch } as StageStep) : s)) }));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-background p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Configurações da etapa</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Descrição</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1">
            <Label>Cor</Label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={cn("h-6 w-6 rounded-full", STAGE_DOT[c], color === c && "ring-2 ring-offset-2 ring-primary")}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            <span className="text-sm">Etapa ativa</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => onSaveStage({ name, description, color, isActive })}>
            <Save className="mr-1 h-4 w-4" /> Salvar etapa
          </Button>
        </div>

        <hr className="my-5" />

        <div className="flex items-center gap-2">
          <Switch checked={doc.enabled} onCheckedChange={(v) => setDoc((d) => ({ ...d, enabled: v }))} />
          <span className="text-sm font-medium">Executar automação ao entrar nesta etapa</span>
        </div>

        <div className="mt-4 space-y-2">
          {doc.steps.map((step, index) => (
            <div key={step.id} className="rounded-lg border p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                {step.type === "wait" && <Clock className="h-4 w-4" />}
                {step.type === "message" && <MessageSquare className="h-4 w-4" />}
                <span>{STEP_CATALOG.find((c) => c.type === step.type)?.label}</span>
                <div className="ml-auto flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={index === 0}
                    onClick={() =>
                      setDoc((d) => {
                        const steps = [...d.steps];
                        const [m] = steps.splice(index, 1);
                        steps.splice(index - 1, 0, m!);
                        return { ...d, steps };
                      })
                    }
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={index === doc.steps.length - 1}
                    onClick={() =>
                      setDoc((d) => {
                        const steps = [...d.steps];
                        const [m] = steps.splice(index, 1);
                        steps.splice(index + 1, 0, m!);
                        return { ...d, steps };
                      })
                    }
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setDoc((d) => ({ ...d, steps: d.steps.filter((s) => s.id !== step.id) }))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {step.type === "wait" && (
                <div className="mt-2 flex items-center gap-2">
                  <select
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                    value={DELAY_PRESETS.some((p) => p.minutes === step.minutes) ? String(step.minutes) : "custom"}
                    onChange={(e) => e.target.value !== "custom" && patchStep(step.id, { minutes: Number(e.target.value) } as never)}
                  >
                    {DELAY_PRESETS.map((p) => (
                      <option key={p.minutes} value={p.minutes}>
                        {p.label}
                      </option>
                    ))}
                    <option value="custom">Personalizado</option>
                  </select>
                  <Input
                    type="number"
                    min={1}
                    className="w-28"
                    value={step.minutes}
                    onChange={(e) => patchStep(step.id, { minutes: Number(e.target.value) } as never)}
                  />
                  <span className="text-xs text-muted-foreground">minutos ({humanDelay(step.minutes)})</span>
                </div>
              )}

              {step.type === "message" && (
                <div className="mt-2 space-y-1">
                  <Textarea rows={3} value={step.text} onChange={(e) => patchStep(step.id, { text: e.target.value } as never)} />
                  <div className="flex flex-wrap gap-1">
                    {STAGE_VARIABLES.map((v) => (
                      <button
                        key={v}
                        className="rounded bg-muted px-1.5 py-0.5 text-[11px]"
                        onClick={() => patchStep(step.id, { text: `${step.text}${v}` } as never)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step.type === "task" && (
                <div className="mt-2 flex gap-2">
                  <Input value={step.taskTitle} onChange={(e) => patchStep(step.id, { taskTitle: e.target.value } as never)} />
                  <Input
                    type="number"
                    className="w-28"
                    value={step.dueInMinutes}
                    onChange={(e) => patchStep(step.id, { dueInMinutes: Number(e.target.value) } as never)}
                  />
                </div>
              )}

              {step.type === "move" && (
                <StageSelect
                  className="mt-2"
                  groups={groups}
                  excludeId={stage.id}
                  value={step.stageId}
                  onChange={(v) => patchStep(step.id, { stageId: v } as never)}
                />
              )}

              {step.type === "notify" && (
                <Input className="mt-2" value={step.text} onChange={(e) => patchStep(step.id, { text: e.target.value } as never)} />
              )}

              {step.type === "check_reply" && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Se o lead respondeu, aplica a ação de resposta abaixo. Se não, continua a sequência.
                </p>
              )}
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            {STEP_CATALOG.map((c) => (
              <Button
                key={c.type}
                variant="outline"
                size="sm"
                onClick={() => setDoc((d) => ({ ...d, steps: [...d.steps, defaultStep(c.type)] }))}
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> {c.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <ActionPicker
            title="Se o lead responder"
            value={doc.onReply}
            groups={groups}
            excludeId={stage.id}
            onChange={(a) => setDoc((d) => ({ ...d, onReply: a }))}
          />
          <ActionPicker
            title="Ao concluir a sequência"
            value={doc.onComplete}
            groups={groups}
            excludeId={stage.id}
            onChange={(a) => setDoc((d) => ({ ...d, onComplete: a }))}
          />
        </div>

        <Button className="mt-5 w-full" onClick={() => onSaveAutomation(doc, doc.enabled)}>
          <Save className="mr-1 h-4 w-4" /> Salvar automação da etapa
        </Button>
      </div>
    </div>
  );
}

function ActionPicker({
  title,
  value,
  groups,
  excludeId,
  onChange,
}: {
  title: string;
  value: StageAction;
  groups: StageGroup[];
  excludeId?: string;
  onChange: (a: StageAction) => void;
}) {
  return (
    <div className="rounded-lg border p-3">
      <p className="mb-2 text-sm font-medium">{title}</p>
      <select
        className="h-9 w-full rounded-md border bg-background px-2 text-sm"
        value={value?.type ?? "stop"}
        onChange={(e) => onChange({ ...value, type: e.target.value as StageAction["type"] })}
      >
        <option value="stop">Parar automação (SDR assume)</option>
        <option value="stay">Permanecer na etapa</option>
        <option value="next_stage">Ir para a próxima etapa</option>
        <option value="stage">Mover para etapa específica (qualquer funil)</option>
        <option value="task">Criar tarefa para o SDR</option>
      </select>
      {value?.type === "stage" && (
        <StageSelect
          className="mt-2"
          groups={groups}
          excludeId={excludeId}
          value={value.stageId ?? ""}
          onChange={(v) => onChange({ ...value, stageId: v })}
        />
      )}
      {value?.type === "task" && (
        <Input
          className="mt-2"
          placeholder="Título da tarefa"
          value={value.taskTitle ?? ""}
          onChange={(e) => onChange({ ...value, taskTitle: e.target.value })}
        />
      )}
    </div>
  );
}

/* ------------------------ adicionar contato ao funil ------------------------ */

type FoundLead = { id: string; name: string; company: string | null; whatsapp: string | null; pipelineName: string | null; stageName: string | null };

function AddContactDialog({
  groups,
  stageId,
  onStageChange,
  onClose,
  search,
  onSubmit,
}: {
  groups: StageGroup[];
  stageId: string;
  onStageChange: (id: string) => void;
  onClose: () => void;
  search: (term: string) => Promise<FoundLead[]>;
  onSubmit: (payload: { leadId?: string | null; name?: string | null; whatsapp?: string | null; email?: string | null }) => void;
}) {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<FoundLead[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      search(term)
        .then((r) => alive && setResults(r))
        .catch(() => alive && setResults([]));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [term]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg space-y-4 rounded-xl bg-background p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Adicionar contato ao funil</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-1">
          <Label>Etapa de destino</Label>
          <StageSelect groups={groups} value={stageId} onChange={onStageChange} />
        </div>

        <div className="flex gap-2">
          {(["existing", "new"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn("rounded-md px-3 py-1.5 text-sm", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {m === "existing" ? "Contato existente" : "Novo contato (teste)"}
            </button>
          ))}
        </div>

        {mode === "existing" ? (
          <div className="space-y-2">
            <Input placeholder="Buscar por nome, empresa, e-mail ou WhatsApp" value={term} onChange={(e) => setTerm(e.target.value)} />
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {results.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setSelected(l.id)}
                  className={cn("w-full rounded-lg border p-2 text-left text-sm", selected === l.id ? "border-primary bg-primary/5" : "hover:bg-muted")}
                >
                  <p className="font-medium">{l.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[l.company, l.whatsapp].filter(Boolean).join(" · ") || "—"}
                    {l.pipelineName ? ` · hoje em ${l.pipelineName}${l.stageName ? ` / ${l.stageName}` : ""}` : ""}
                  </p>
                </button>
              ))}
              {!results.length && <p className="py-4 text-center text-xs text-muted-foreground">Nenhum contato encontrado.</p>}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Input placeholder="Nome do contato" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="WhatsApp (ex: 5511999999999)" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            <Input placeholder="E-mail (opcional)" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        )}

        <Button
          className="w-full"
          disabled={!stageId || (mode === "existing" ? !selected : !name.trim())}
          onClick={() => (mode === "existing" ? onSubmit({ leadId: selected }) : onSubmit({ name, whatsapp, email }))}
        >
          <UserPlus className="mr-1 h-4 w-4" /> Adicionar e iniciar automação
        </Button>
      </div>
    </div>
  );
}
