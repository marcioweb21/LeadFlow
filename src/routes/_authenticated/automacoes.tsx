import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Clock, GitBranch, Pause, Play, Plus, Save, Trash2, X, Zap } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FunnelsTab, TriggersTab } from "@/components/automations/funnel-manager";
import { EmptyState, formatDateTime } from "@/components/ui-bits";
import {
  listFlows,
  saveFlow,
  setFlowActive,
  deleteFlow,
  listRuns,
  listQueue,
  listAutomationLogs,
  resumeAutomationRun,
  cancelAutomationRun,
  runAutomationTick,
} from "@/lib/automations.functions";
import { listEvents, retryEvent } from "@/lib/ops.functions";
import { listTeam } from "@/lib/settings.functions";
import {
  CONDITION_FIELDS,
  CONDITION_OPS,
  MESSAGE_VARIABLES,
  NODE_CATALOG,
  RUN_STATUS_LABEL,
  TRIGGERS,
  defaultNode,
  type FlowNode,
  type FlowNodeType,
} from "@/lib/automation/types";
import { DEFAULT_STAGES } from "@/lib/pipeline-config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/automacoes")({
  head: () => ({
    meta: [
      { title: "Automações e follow-up — LeadFlow" },
      { name: "description", content: "Fluxos visuais de follow-up, lembretes de reunião e intervenção manual do SDR." },
      { property: "og:title", content: "Automações e follow-up" },
      { property: "og:description", content: "Motor de automações com esperas, condições e envio de WhatsApp." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AutomationsPage,
});

type TabKey = "funnels" | "triggers" | "flows" | "runs" | "queue" | "logs" | "events";

const TABS: { key: TabKey; label: string }[] = [
  { key: "funnels", label: "Funis de mensagens" },
  { key: "triggers", label: "Gatilhos" },
  { key: "flows", label: "Fluxos avançados" },
  { key: "runs", label: "Execuções" },
  { key: "queue", label: "Fila" },
  { key: "logs", label: "Histórico" },
  { key: "events", label: "Eventos de conversão" },
];

type Draft = {
  id?: string;
  name: string;
  description: string;
  triggerType: string;
  stageKey: string;
  stopOnReply: boolean;
  allowReentry: boolean;
  isActive: boolean;
  businessHours: { enabled: boolean; start: string; end: string; days: number[] };
  nodes: FlowNode[];
};

const EMPTY_DRAFT: Draft = {
  name: "",
  description: "",
  triggerType: "meeting_scheduled",
  stageKey: "",
  stopOnReply: true,
  allowReentry: false,
  isActive: false,
  businessHours: { enabled: false, start: "08:00", end: "18:00", days: [1, 2, 3, 4, 5] },
  nodes: [],
};

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];

function AutomationsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>("funnels");
  const [draft, setDraft] = useState<Draft | null>(null);

  const fetchFlows = useServerFn(listFlows);
  const persist = useServerFn(saveFlow);
  const toggle = useServerFn(setFlowActive);
  const removeFlow = useServerFn(deleteFlow);
  const fetchRuns = useServerFn(listRuns);
  const fetchQueue = useServerFn(listQueue);
  const fetchLogs = useServerFn(listAutomationLogs);
  const resume = useServerFn(resumeAutomationRun);
  const cancel = useServerFn(cancelAutomationRun);
  const tick = useServerFn(runAutomationTick);
  const fetchEvents = useServerFn(listEvents);
  const retry = useServerFn(retryEvent);
  const fetchTeam = useServerFn(listTeam);

  const flows = useQuery({ queryKey: ["automation-flows"], queryFn: () => fetchFlows() });
  const runs = useQuery({ queryKey: ["automation-runs"], queryFn: () => fetchRuns({ data: {} }), enabled: tab === "runs" });
  const queue = useQuery({ queryKey: ["automation-queue"], queryFn: () => fetchQueue(), enabled: tab === "queue" });
  const logs = useQuery({ queryKey: ["automation-logs"], queryFn: () => fetchLogs({ data: {} }), enabled: tab === "logs" });
  const events = useQuery({ queryKey: ["events"], queryFn: () => fetchEvents({ data: {} }), enabled: tab === "events" });
  const team = useQuery({ queryKey: ["team"], queryFn: () => fetchTeam() });

  const act = (promise: Promise<unknown>, message: string, keys: string[]) =>
    promise
      .then(() => {
        keys.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
        toast.success(message);
      })
      .catch((e: Error) => toast.error(e.message));

  const openFlow = (flow: any) =>
    setDraft({
      id: flow.id,
      name: flow.name,
      description: flow.description ?? "",
      triggerType: flow.trigger_type,
      stageKey: flow.trigger_config?.stageKey ?? "",
      stopOnReply: flow.stop_on_reply,
      allowReentry: flow.allow_reentry,
      isActive: flow.is_active,
      businessHours: flow.business_hours ?? EMPTY_DRAFT.businessHours,
      nodes: (flow.graph?.nodes ?? []) as FlowNode[],
    });

  if (draft) {
    return (
      <AppShell title={draft.id ? "Editar fluxo" : "Novo fluxo"} subtitle="Gatilho → esperas → mensagens → condições">
        <FlowBuilder
          draft={draft}
          setDraft={setDraft}
          team={team.data?.members ?? []}
          onCancel={() => setDraft(null)}
          onSave={(publish) =>
            act(
              persist({
                data: {
                  ...(draft.id ? { id: draft.id } : {}),
                  name: draft.name.trim(),
                  description: draft.description || null,
                  triggerType: draft.triggerType,
                  triggerConfig: draft.triggerType === "stage_entered" ? { stageKey: draft.stageKey } : {},
                  graph: { nodes: draft.nodes, startId: draft.nodes[0]?.id ?? null },
                  businessHours: draft.businessHours,
                  stopOnReply: draft.stopOnReply,
                  allowReentry: draft.allowReentry,
                  isActive: publish ?? draft.isActive,
                },
              }),
              publish ? "Fluxo publicado" : "Fluxo salvo",
              ["automation-flows"],
            ).then(() => setDraft(null))
          }
        />
      </AppShell>
    );
  }

  return (
    <AppShell title="Automações" subtitle="Follow-up, lembretes de reunião e intervenção do SDR">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              tab === t.key ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {t.label}
          </button>
        ))}
        {tab === "flows" && (
          <Button size="sm" className="ml-auto" onClick={() => setDraft({ ...EMPTY_DRAFT, nodes: [] })}>
            <Plus className="mr-2 h-4 w-4" /> Novo fluxo
          </Button>
        )}
        {tab === "queue" && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            onClick={() => act(tick(), "Fila processada", ["automation-queue", "automation-runs", "automation-logs"])}
          >
            Processar agora
          </Button>
        )}
      </div>

      {tab === "funnels" && <FunnelsTab />}
      {tab === "triggers" && <TriggersTab />}

      {tab === "flows" && (
        <div className="space-y-3">
          {flows.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {flows.data?.length === 0 && (
            <EmptyState title="Nenhum fluxo criado" description="Crie um fluxo de follow-up ou lembretes de reunião." />
          )}
          {(flows.data ?? []).map((flow: any) => (
            <div key={flow.id} className="card-soft flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{flow.name}</p>
                <p className="text-xs text-muted-foreground">
                  {TRIGGERS.find((t) => t.value === flow.trigger_type)?.label ?? flow.trigger_type}
                  {flow.trigger_config?.stageKey ? ` · ${flow.trigger_config.stageKey}` : ""} · {flow.graph?.nodes?.length ?? 0} passos ·{" "}
                  {flow.activeRuns} leads ativos
                </p>
              </div>
              <div className="ml-auto flex items-center gap-3">
                <Switch
                  checked={flow.is_active}
                  onCheckedChange={(v) => act(toggle({ data: { id: flow.id, isActive: v } }), v ? "Fluxo ativado" : "Fluxo pausado", ["automation-flows"])}
                />
                <Button variant="outline" size="sm" onClick={() => openFlow(flow)}>
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={() => act(removeFlow({ data: { id: flow.id } }), "Fluxo removido", ["automation-flows"])}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "runs" && (
        <div className="space-y-2">
          {runs.data?.length === 0 && <EmptyState title="Nenhuma execução" description="Os leads inscritos nos fluxos aparecem aqui." />}
          {(runs.data ?? []).map((run: any) => (
            <div key={run.id} className="card-soft flex flex-wrap items-center gap-3 p-3 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{run.leads?.name ?? "Lead"}</p>
                <p className="text-xs text-muted-foreground">
                  {run.automation_flows?.name} · {run.last_action ?? "aguardando"} · {formatDateTime(run.updated_at)}
                  {run.pause_reason ? ` · ${run.pause_reason}` : ""}
                </p>
              </div>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs",
                  run.status === "active"
                    ? "bg-emerald-100 text-emerald-700"
                    : run.status === "paused"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-slate-100 text-slate-600",
                )}
              >
                {RUN_STATUS_LABEL[run.status] ?? run.status}
              </span>
              <div className="ml-auto flex gap-2">
                {run.status === "paused" && (
                  <Button size="sm" variant="outline" onClick={() => act(resume({ data: { runId: run.id } }), "Fluxo retomado", ["automation-runs"])}>
                    <Play className="mr-1 h-3.5 w-3.5" /> Retomar
                  </Button>
                )}
                {(run.status === "active" || run.status === "paused") && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => act(cancel({ data: { runId: run.id } }), "Execução encerrada", ["automation-runs"])}
                  >
                    Encerrar
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "queue" && (
        <div className="space-y-2">
          {queue.data?.length === 0 && <EmptyState title="Fila vazia" description="Nenhuma ação programada no momento." />}
          {(queue.data ?? []).map((job: any) => (
            <div key={job.id} className="card-soft flex flex-wrap items-center gap-3 p-3 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{job.kind}</span>
              <span className="text-xs text-muted-foreground">{job.leads?.name ?? "—"}</span>
              <span className="text-xs text-muted-foreground">{job.automation_flows?.name}</span>
              <span className="text-xs">{formatDateTime(job.scheduled_at)}</span>
              <span
                className={cn(
                  "ml-auto rounded-full px-2 py-0.5 text-xs",
                  job.status === "failed" ? "bg-rose-100 text-rose-700" : job.status === "paused" ? "bg-amber-100 text-amber-700" : "bg-sky-100 text-sky-700",
                )}
              >
                {job.status}
              </span>
              {job.last_error && <span className="w-full text-xs text-rose-600">{job.last_error}</span>}
            </div>
          ))}
        </div>
      )}

      {tab === "logs" && (
        <div className="space-y-2">
          {logs.data?.length === 0 && <EmptyState title="Sem histórico" description="As ações executadas aparecem aqui." />}
          {(logs.data ?? []).map((row: any) => (
            <div key={row.id} className="card-soft flex flex-wrap items-center gap-3 p-3 text-sm">
              <span className="font-medium">{row.action}</span>
              <span className="text-xs text-muted-foreground">{row.leads?.name ?? "—"}</span>
              <span className="text-xs text-muted-foreground">{row.automation_flows?.name ?? ""}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs", row.status === "error" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700")}>
                {row.status}
              </span>
              <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(row.created_at)}</span>
              {row.message && <span className="w-full text-xs text-muted-foreground">{row.message}</span>}
            </div>
          ))}
        </div>
      )}

      {tab === "events" && (
        <div className="space-y-2">
          {events.data?.length === 0 && <EmptyState title="Nenhum evento registrado" description="Eventos de conversão aparecem aqui." />}
          {(events.data ?? []).map((event: any) => (
            <div key={event.id} className="card-soft flex flex-wrap items-center gap-3 p-3 text-sm">
              <span className="font-medium">{event.name}</span>
              <span className="text-xs text-muted-foreground">{event.leads?.name ?? "—"}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs",
                  event.status === "sent" || event.status === "queued" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700",
                )}
              >
                {event.status}
              </span>
              <span className="text-xs text-muted-foreground">{formatDateTime(event.created_at)}</span>
              <Button variant="ghost" size="sm" className="ml-auto" onClick={() => act(retry({ data: { id: event.id } }), "Evento reprocessado", ["events"])}>
                Reprocessar
              </Button>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}

/* ------------------------------------------------------------------ */
/* Construtor visual                                                    */
/* ------------------------------------------------------------------ */

function FlowBuilder({
  draft,
  setDraft,
  team,
  onSave,
  onCancel,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  team: any[];
  onSave: (publish?: boolean) => void;
  onCancel: () => void;
}) {
  const trigger = useMemo(() => TRIGGERS.find((t) => t.value === draft.triggerType), [draft.triggerType]);

  const update = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const updateNode = (id: string, patch: Partial<FlowNode>) =>
    update({ nodes: draft.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) });

  const addNode = (type: FlowNodeType) => {
    const node = defaultNode(type);
    const nodes = [...draft.nodes];
    const last = nodes[nodes.length - 1];
    if (last && last.type !== "condition") last.next = node.id;
    nodes.push(node);
    update({ nodes });
  };

  const removeNode = (id: string) => {
    const nodes = draft.nodes
      .filter((n) => n.id !== id)
      .map((n) => ({
        ...n,
        next: n.next === id ? null : n.next,
        onTrue: n.onTrue === id ? null : n.onTrue,
        onFalse: n.onFalse === id ? null : n.onFalse,
      }));
    // religa sequência simples
    nodes.forEach((n, i) => {
      if (n.type !== "condition" && !n.next && nodes[i + 1]) n.next = nodes[i + 1]!.id;
    });
    update({ nodes });
  };

  const nodeOptions = draft.nodes.map((n) => ({ value: n.id, label: `${NODE_CATALOG.find((c) => c.type === n.type)?.label ?? n.type}` }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
        </Button>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" disabled={draft.name.trim().length < 2} onClick={() => onSave(false)}>
            <Save className="mr-2 h-4 w-4" /> Salvar rascunho
          </Button>
          <Button size="sm" disabled={draft.name.trim().length < 2 || draft.nodes.length === 0} onClick={() => onSave(true)}>
            <Zap className="mr-2 h-4 w-4" /> Publicar e ativar
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <div className="card-soft space-y-3 p-5">
            <h2 className="text-sm font-semibold">Configuração</h2>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Nome do fluxo</Label>
              <Input value={draft.name} onChange={(e) => update({ name: e.target.value })} placeholder="Lembretes de reunião" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Descrição</Label>
              <Input value={draft.description} onChange={(e) => update({ description: e.target.value })} placeholder="Opcional" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Gatilho</Label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={draft.triggerType}
                onChange={(e) => update({ triggerType: e.target.value })}
              >
                {TRIGGERS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">{trigger?.hint}</p>
            </div>
            {trigger?.needsStage && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Etapa</Label>
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={draft.stageKey}
                  onChange={(e) => update({ stageKey: e.target.value })}
                >
                  <option value="">Qualquer etapa</option>
                  {DEFAULT_STAGES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="card-soft space-y-3 p-5">
            <h2 className="text-sm font-semibold">Regras de segurança</h2>
            <label className="flex items-center justify-between text-sm">
              Pausar quando o lead responder
              <Switch checked={draft.stopOnReply} onCheckedChange={(v) => update({ stopOnReply: v })} />
            </label>
            <label className="flex items-center justify-between text-sm">
              Permitir reentrada do mesmo lead
              <Switch checked={draft.allowReentry} onCheckedChange={(v) => update({ allowReentry: v })} />
            </label>
            <label className="flex items-center justify-between text-sm">
              Respeitar horário comercial
              <Switch
                checked={draft.businessHours.enabled}
                onCheckedChange={(v) => update({ businessHours: { ...draft.businessHours, enabled: v } })}
              />
            </label>
            {draft.businessHours.enabled && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    type="time"
                    value={draft.businessHours.start}
                    onChange={(e) => update({ businessHours: { ...draft.businessHours, start: e.target.value } })}
                  />
                  <Input
                    type="time"
                    value={draft.businessHours.end}
                    onChange={(e) => update({ businessHours: { ...draft.businessHours, end: e.target.value } })}
                  />
                </div>
                <div className="flex gap-1">
                  {WEEK.map((d, i) => (
                    <button
                      key={i}
                      onClick={() =>
                        update({
                          businessHours: {
                            ...draft.businessHours,
                            days: draft.businessHours.days.includes(i)
                              ? draft.businessHours.days.filter((x) => x !== i)
                              : [...draft.businessHours.days, i],
                          },
                        })
                      }
                      className={cn(
                        "h-8 w-8 rounded-full border text-xs",
                        draft.businessHours.days.includes(i) ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground",
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="card-soft space-y-2 p-5">
            <h2 className="text-sm font-semibold">Adicionar passo</h2>
            {NODE_CATALOG.map((item) => (
              <button
                key={item.type}
                onClick={() => addNode(item.type)}
                className="w-full rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-muted"
              >
                <span className="font-medium">{item.label}</span>
                <span className="block text-xs text-muted-foreground">{item.description}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="card-soft flex items-center gap-3 border-primary/40 bg-primary/5 p-4">
            <Zap className="h-4 w-4 text-primary" />
            <div>
              <p className="text-sm font-semibold">{trigger?.label}</p>
              <p className="text-xs text-muted-foreground">Início do fluxo</p>
            </div>
          </div>

          {draft.nodes.length === 0 && <EmptyState title="Fluxo vazio" description="Adicione passos ao lado para montar a jornada." />}

          {draft.nodes.map((node, index) => (
            <div key={node.id} className="card-soft space-y-3 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-semibold">{index + 1}</span>
                <span className="text-sm font-semibold">{NODE_CATALOG.find((c) => c.type === node.type)?.label ?? node.type}</span>
                <Button variant="ghost" size="sm" className="ml-auto text-destructive" onClick={() => removeNode(node.id)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>

              {node.type === "wait" && (
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    className="w-28"
                    value={node.minutes ?? 60}
                    onChange={(e) => updateNode(node.id, { minutes: Number(e.target.value) })}
                  />
                  <span className="text-xs text-muted-foreground">minutos de espera</span>
                </div>
              )}

              {node.type === "wait_until_meeting" && (
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    className="w-28"
                    value={node.beforeMinutes ?? 1440}
                    onChange={(e) => updateNode(node.id, { beforeMinutes: Number(e.target.value) })}
                  />
                  <span className="text-xs text-muted-foreground">minutos antes da reunião (1440 = 24h)</span>
                </div>
              )}

              {node.type === "send_whatsapp" && (
                <div className="space-y-2">
                  <Textarea rows={4} value={node.text ?? ""} onChange={(e) => updateNode(node.id, { text: e.target.value })} />
                  <div className="flex flex-wrap gap-1">
                    {MESSAGE_VARIABLES.map((v) => (
                      <button
                        key={v}
                        onClick={() => updateNode(node.id, { text: `${node.text ?? ""}${v}` })}
                        className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted"
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {node.type === "condition" && (
                <div className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <select
                      className="h-10 rounded-md border border-input bg-background px-2 text-sm"
                      value={node.field ?? ""}
                      onChange={(e) => updateNode(node.id, { field: e.target.value })}
                    >
                      {CONDITION_FIELDS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <select
                      className="h-10 rounded-md border border-input bg-background px-2 text-sm"
                      value={node.op ?? "eq"}
                      onChange={(e) => updateNode(node.id, { op: e.target.value })}
                    >
                      {CONDITION_OPS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <Input value={node.value ?? ""} onChange={(e) => updateNode(node.id, { value: e.target.value })} placeholder="valor" />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <BranchSelect
                      label="Se sim, ir para"
                      value={node.onTrue ?? ""}
                      options={nodeOptions.filter((o) => o.value !== node.id)}
                      onChange={(v) => updateNode(node.id, { onTrue: v || null })}
                    />
                    <BranchSelect
                      label="Se não, ir para"
                      value={node.onFalse ?? ""}
                      options={nodeOptions.filter((o) => o.value !== node.id)}
                      onChange={(v) => updateNode(node.id, { onFalse: v || null })}
                    />
                  </div>
                </div>
              )}

              {node.type === "move_stage" && (
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={node.stageKey ?? ""}
                  onChange={(e) => updateNode(node.id, { stageKey: e.target.value })}
                >
                  <option value="">Selecione a etapa</option>
                  {DEFAULT_STAGES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}

              {node.type === "assign_owner" && (
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={node.ownerId ?? ""}
                  onChange={(e) => updateNode(node.id, { ownerId: e.target.value || null })}
                >
                  <option value="">Sem responsável</option>
                  {team.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name ?? m.email}
                    </option>
                  ))}
                </select>
              )}

              {node.type === "create_task" && (
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input value={node.taskTitle ?? ""} onChange={(e) => updateNode(node.id, { taskTitle: e.target.value })} placeholder="Título" />
                  <Input value={node.taskType ?? ""} onChange={(e) => updateNode(node.id, { taskType: e.target.value })} placeholder="Tipo" />
                  <Input
                    type="number"
                    value={node.dueInMinutes ?? 60}
                    onChange={(e) => updateNode(node.id, { dueInMinutes: Number(e.target.value) })}
                    placeholder="Prazo (min)"
                  />
                </div>
              )}

              {node.type === "notify" && (
                <Input value={node.text ?? ""} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder="Mensagem interna" />
              )}

              {node.type === "update_field" && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input value={node.fieldKey ?? ""} onChange={(e) => updateNode(node.id, { fieldKey: e.target.value })} placeholder="Campo" />
                  <Input value={node.fieldValue ?? ""} onChange={(e) => updateNode(node.id, { fieldValue: e.target.value })} placeholder="Valor" />
                </div>
              )}

              {node.type !== "condition" && node.type !== "end" && (
                <BranchSelect
                  label="Próximo passo"
                  value={node.next ?? ""}
                  options={nodeOptions.filter((o) => o.value !== node.id)}
                  onChange={(v) => updateNode(node.id, { next: v || null })}
                />
              )}
            </div>
          ))}

          {draft.nodes.length > 0 && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <GitBranch className="h-3.5 w-3.5" /> Passos sem “próximo passo” encerram o fluxo.{" "}
              <Pause className="h-3.5 w-3.5" /> Respostas do lead pausam a automação automaticamente.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function BranchSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <select
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Encerrar fluxo</option>
        {options.map((o, i) => (
          <option key={o.value} value={o.value}>
            {i + 1}. {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
