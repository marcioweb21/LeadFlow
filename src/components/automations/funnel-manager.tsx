import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowDown, ArrowLeft, Clock, MessageSquare, Pencil, Plus, Save, Target, Trash2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui-bits";
import { cn } from "@/lib/utils";
import {
  DEFAULT_RULES,
  MESSAGE_VARS,
  TRIGGER_EVENTS,
  defaultMessage,
  delayToSeconds,
  formatSeconds,
  secondsToDelay,
  type Delay,
  type FunnelMessage,
  type FunnelRules,
} from "@/lib/automation/funnel";
import {
  listFunnels,
  saveFunnel,
  setFunnelActive,
  deleteFunnel,
  duplicateFunnel,
  listTriggers,
  saveTrigger,
  setTriggerActive,
  deleteTrigger,
} from "@/lib/funnels.functions";
import { listPipelines } from "@/lib/pipelines.functions";
import { listTeam } from "@/lib/settings.functions";

/* ------------------------------------------------------------------ */
/* Hooks compartilhados                                                 */
/* ------------------------------------------------------------------ */

function useFunnelData() {
  const fetchFunnels = useServerFn(listFunnels);
  const fetchTriggers = useServerFn(listTriggers);
  const fetchPipelines = useServerFn(listPipelines);
  const fetchTeam = useServerFn(listTeam);
  const funnels = useQuery({ queryKey: ["msg-funnels"], queryFn: () => fetchFunnels() });
  const triggers = useQuery({ queryKey: ["msg-triggers"], queryFn: () => fetchTriggers() });
  const pipelines = useQuery({ queryKey: ["pipelines"], queryFn: () => fetchPipelines() });
  const team = useQuery({ queryKey: ["team"], queryFn: () => fetchTeam() });
  return { funnels, triggers, pipelines, team };
}

function DelayFields({ value, onChange }: { value: Delay; onChange: (d: Delay) => void }) {
  const field = (key: keyof Delay, label: string) => (
    <div key={key}>
      <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</Label>
      <Input
        type="number"
        min={0}
        value={value[key] ?? 0}
        onChange={(e) => onChange({ ...value, [key]: Math.max(0, Number(e.target.value) || 0) })}
      />
    </div>
  );
  return (
    <div className="grid grid-cols-4 gap-2">
      {field("days", "Dias")}
      {field("hours", "Horas")}
      {field("minutes", "Min")}
      {field("seconds", "Seg")}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Funis de mensagens                                                   */
/* ------------------------------------------------------------------ */

type FunnelDraft = {
  id?: string;
  name: string;
  description: string;
  isActive: boolean;
  messages: FunnelMessage[];
  rules: FunnelRules;
};

const EMPTY_FUNNEL: FunnelDraft = {
  name: "",
  description: "",
  isActive: true,
  messages: [],
  rules: JSON.parse(JSON.stringify(DEFAULT_RULES)) as FunnelRules,
};

export function FunnelsTab() {
  const queryClient = useQueryClient();
  const { funnels, triggers, pipelines, team } = useFunnelData();
  const [draft, setDraft] = useState<FunnelDraft | null>(null);
  const [editingMessage, setEditingMessage] = useState<FunnelMessage | null>(null);

  const persist = useServerFn(saveFunnel);
  const toggle = useServerFn(setFunnelActive);
  const remove = useServerFn(deleteFunnel);
  const clone = useServerFn(duplicateFunnel);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["msg-funnels"] });
    queryClient.invalidateQueries({ queryKey: ["msg-triggers"] });
  };

  const stageName = (stageId?: string | null) => {
    for (const p of pipelines.data?.pipelines ?? []) {
      const s = (p.stages ?? []).find((st: any) => st.id === stageId);
      if (s) return `${p.name} → ${s.name}`;
    }
    return "—";
  };

  const save = async () => {
    if (!draft) return;
    try {
      await persist({
        data: {
          ...(draft.id ? { id: draft.id } : {}),
          name: draft.name,
          description: draft.description,
          isActive: draft.isActive,
          messages: draft.messages,
          rules: draft.rules,
        },
      });
      toast.success("Funil salvo");
      setDraft(null);
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  /* ------------------------- listagem ------------------------- */
  if (!draft) {
    const rows = funnels.data ?? [];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Funis de mensagens</h2>
            <p className="text-sm text-muted-foreground">Crie a sequência de mensagens uma vez e reutilize em vários gatilhos.</p>
          </div>
          <Button onClick={() => setDraft({ ...EMPTY_FUNNEL, rules: JSON.parse(JSON.stringify(DEFAULT_RULES)) })}>
            <Plus className="mr-2 h-4 w-4" /> Criar funil de mensagens
          </Button>
        </div>

        {rows.length === 0 ? (
          <EmptyState title="Nenhum funil criado" description="Comece criando o seu primeiro funil de mensagens, ex.: Follow Up 1." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((f: any) => (
              <div key={f.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{f.name}</p>
                    {f.description && <p className="text-xs text-muted-foreground">{f.description}</p>}
                  </div>
                  <Switch
                    checked={f.is_active}
                    onCheckedChange={async (v) => {
                      await toggle({ data: { id: f.id, isActive: v } });
                      refresh();
                    }}
                  />
                </div>
                <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                  <p>{(f.messages ?? []).length} mensagens</p>
                  <p>{(f.triggers ?? []).length} gatilhos</p>
                  <p>{f.activeLeads} leads ativos</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDraft({
                        id: f.id,
                        name: f.name,
                        description: f.description ?? "",
                        isActive: f.is_active,
                        messages: (f.messages ?? []) as FunnelMessage[],
                        rules: (f.rules?.onReply ? f.rules : DEFAULT_RULES) as FunnelRules,
                      })
                    }
                  >
                    <Pencil className="mr-2 h-3.5 w-3.5" /> Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await clone({ data: { id: f.id } });
                      refresh();
                    }}
                  >
                    Duplicar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={async () => {
                      if (!confirm("Excluir este funil?")) return;
                      await remove({ data: { id: f.id } });
                      refresh();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ------------------------- editor ------------------------- */
  const linked = (triggers.data ?? []).filter((t: any) => t.flow_id === draft.id);
  const updateMessage = (msg: FunnelMessage) =>
    setDraft({ ...draft, messages: draft.messages.map((m) => (m.id === msg.id ? msg : m)) });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
        </Button>
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Switch checked={draft.isActive} onCheckedChange={(v) => setDraft({ ...draft, isActive: v })} />
            <span className="text-sm text-muted-foreground">{draft.isActive ? "Ativo" : "Inativo"}</span>
          </div>
          <Button onClick={save}>
            <Save className="mr-2 h-4 w-4" /> Salvar funil
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Nome do funil</Label>
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Follow Up 1" />
              </div>
              <div>
                <Label>Descrição</Label>
                <Input
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="Sequência para leads que não responderam"
                />
              </div>
            </div>
          </div>

          {/* Sequência vertical */}
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold">
                <MessageSquare className="h-4 w-4 text-primary" /> Mensagens
              </h3>
              <Button size="sm" variant="outline" onClick={() => setEditingMessage(defaultMessage(draft.messages.length))}>
                <Plus className="mr-2 h-3.5 w-3.5" /> Adicionar mensagem
              </Button>
            </div>

            {draft.messages.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma mensagem ainda. Adicione a primeira.</p>
            ) : (
              <div className="mx-auto flex max-w-md flex-col items-center">
                {draft.messages.map((m, i) => (
                  <div key={m.id} className="w-full">
                    <div className={cn("w-full rounded-xl border border-border bg-background p-4", !m.active && "opacity-50")}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{m.name}</p>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setEditingMessage(m)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => setDraft({ ...draft, messages: draft.messages.filter((x) => x.id !== m.id) })}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">{m.text || "—"}</p>
                      <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        {m.timing === "before_meeting"
                          ? `${formatSeconds((m.beforeMinutes ?? 1440) * 60)} antes da reunião`
                          : `${formatSeconds(delayToSeconds(m.delay))} ${i === 0 ? "após o início do funil" : "após a mensagem anterior"}`}
                      </p>
                    </div>
                    {i < draft.messages.length - 1 && (
                      <div className="flex justify-center py-1 text-muted-foreground">
                        <ArrowDown className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Regras */}
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="mb-3 flex items-center gap-2 font-semibold">
              <Zap className="h-4 w-4 text-primary" /> Regras do funil
            </h3>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Switch
                  checked={draft.rules.onReply.enabled}
                  onCheckedChange={(v) => setDraft({ ...draft, rules: { onReply: { ...draft.rules.onReply, enabled: v } } })}
                />
                <span className="text-sm">Se o lead responder no WhatsApp</span>
              </div>
              {draft.rules.onReply.enabled && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>Ação</Label>
                    <select
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                      value={draft.rules.onReply.action}
                      onChange={(e) =>
                        setDraft({ ...draft, rules: { onReply: { ...draft.rules.onReply, action: e.target.value as any } } })
                      }
                    >
                      <option value="stop">Parar funil</option>
                      <option value="pause">Pausar funil</option>
                      <option value="continue">Continuar enviando</option>
                    </select>
                  </div>
                  <div>
                    <Label>Mover para etapa</Label>
                    <select
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                      value={draft.rules.onReply.moveStageId ?? ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          rules: { onReply: { ...draft.rules.onReply, moveStageId: e.target.value || null } },
                        })
                      }
                    >
                      <option value="">Não mover</option>
                      {(pipelines.data?.pipelines ?? []).map((p: any) => (
                        <optgroup key={p.id} label={p.name}>
                          {(p.stages ?? []).map((s: any) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Atribuir SDR</Label>
                    <select
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                      value={draft.rules.onReply.assignOwnerId ?? ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          rules: { onReply: { ...draft.rules.onReply, assignOwnerId: e.target.value || null } },
                        })
                      }
                    >
                      <option value="">Manter responsável</option>
                      {((team.data as any)?.members ?? []).map((m: any) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name ?? m.email}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Criar tarefa para o SDR</Label>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={draft.rules.onReply.createTask}
                        onCheckedChange={(v) =>
                          setDraft({ ...draft, rules: { onReply: { ...draft.rules.onReply, createTask: v } } })
                        }
                      />
                      <Input
                        value={draft.rules.onReply.taskTitle ?? ""}
                        onChange={(e) =>
                          setDraft({ ...draft, rules: { onReply: { ...draft.rules.onReply, taskTitle: e.target.value } } })
                        }
                        placeholder="Assumir atendimento"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Gatilhos vinculados */}
        <div className="space-y-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <Target className="h-4 w-4 text-primary" /> Gatilhos vinculados
            </h3>
            {!draft.id ? (
              <p className="text-sm text-muted-foreground">Salve o funil para vincular gatilhos.</p>
            ) : linked.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum gatilho ainda. Crie um na aba Gatilhos.</p>
            ) : (
              <div className="space-y-2">
                {linked.map((t: any) => (
                  <div key={t.id} className="rounded-lg border border-border p-3 text-sm">
                    <p className="font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{stageName(t.stage_id)}</p>
                    <p className="text-xs text-muted-foreground">
                      {TRIGGER_EVENTS.find((e) => e.value === t.event)?.label} · aguardar {formatSeconds(t.delay_seconds)}
                    </p>
                    <p className={cn("text-xs", t.is_active ? "text-emerald-500" : "text-muted-foreground")}>
                      ● {t.is_active ? "Ativo" : "Inativo"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {editingMessage && (
        <MessageDialog
          message={editingMessage}
          isFirst={draft.messages.findIndex((m) => m.id === editingMessage.id) === 0 || draft.messages.length === 0}
          onClose={() => setEditingMessage(null)}
          onSave={(msg) => {
            const exists = draft.messages.some((m) => m.id === msg.id);
            if (exists) updateMessage(msg);
            else setDraft({ ...draft, messages: [...draft.messages, msg] });
            setEditingMessage(null);
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dialog de mensagem                                                   */
/* ------------------------------------------------------------------ */

function MessageDialog({
  message,
  isFirst,
  onClose,
  onSave,
}: {
  message: FunnelMessage;
  isFirst: boolean;
  onClose: () => void;
  onSave: (m: FunnelMessage) => void;
}) {
  const [draft, setDraft] = useState<FunnelMessage>(message);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold">Mensagem automática</h3>
        <div className="mt-4 space-y-3">
          <div>
            <Label>Nome interno</Label>
            <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div>
            <Label>Canal</Label>
            <Input value="WhatsApp" disabled />
          </div>
          <div>
            <Label>Mensagem</Label>
            <Textarea rows={6} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
            <div className="mt-2 flex flex-wrap gap-1">
              {MESSAGE_VARS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setDraft({ ...draft, text: `${draft.text}${v}` })}
                  className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>Quando enviar</Label>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
              value={draft.timing}
              onChange={(e) => setDraft({ ...draft, timing: e.target.value as FunnelMessage["timing"] })}
            >
              <option value="after_previous">{isFirst ? "Após o início do funil" : "Após a mensagem anterior"}</option>
              <option value="before_meeting">Antes da reunião agendada</option>
            </select>
          </div>
          {draft.timing === "before_meeting" ? (
            <div>
              <Label>Minutos antes da reunião (1440 = 24h)</Label>
              <Input
                type="number"
                min={0}
                value={draft.beforeMinutes ?? 1440}
                onChange={(e) => setDraft({ ...draft, beforeMinutes: Number(e.target.value) || 0 })}
              />
            </div>
          ) : (
            <DelayFields value={draft.delay} onChange={(d) => setDraft({ ...draft, delay: d })} />
          )}
          <div className="flex items-center gap-2">
            <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
            <span className="text-sm text-muted-foreground">Mensagem ativa</span>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => onSave(draft)}>Salvar mensagem</Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gatilhos                                                             */
/* ------------------------------------------------------------------ */

type TriggerDraft = {
  id?: string;
  flowId: string;
  name: string;
  event: string;
  pipelineId: string | null;
  stageId: string | null;
  delay: Delay;
  isActive: boolean;
};

export function TriggersTab() {
  const queryClient = useQueryClient();
  const { funnels, triggers, pipelines } = useFunnelData();
  const [draft, setDraft] = useState<TriggerDraft | null>(null);
  const persist = useServerFn(saveTrigger);
  const toggle = useServerFn(setTriggerActive);
  const remove = useServerFn(deleteTrigger);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["msg-triggers"] });
  const pipelineList = pipelines.data?.pipelines ?? [];
  const stagesOf = (pipelineId: string | null) =>
    (pipelineList.find((p: any) => p.id === pipelineId)?.stages ?? []) as any[];

  const eventDef = useMemo(() => TRIGGER_EVENTS.find((e) => e.value === draft?.event), [draft?.event]);

  const save = async () => {
    if (!draft) return;
    if (!draft.flowId) {
      toast.error("Escolha o funil de mensagens");
      return;
    }
    try {
      await persist({
        data: {
          ...(draft.id ? { id: draft.id } : {}),
          flowId: draft.flowId,
          name: draft.name || "Gatilho",
          event: draft.event,
          pipelineId: draft.pipelineId,
          stageId: draft.stageId,
          delaySeconds: delayToSeconds(draft.delay),
          isActive: draft.isActive,
        },
      });
      toast.success("Gatilho salvo");
      setDraft(null);
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Gatilhos</h2>
          <p className="text-sm text-muted-foreground">Definem onde e quando um funil de mensagens começa.</p>
        </div>
        <Button
          onClick={() =>
            setDraft({
              flowId: (funnels.data ?? [])[0]?.id ?? "",
              name: "Novo gatilho",
              event: "stage_entered",
              pipelineId: pipelineList[0]?.id ?? null,
              stageId: null,
              delay: { days: 0, hours: 0, minutes: 5, seconds: 0 },
              isActive: true,
            })
          }
        >
          <Plus className="mr-2 h-4 w-4" /> Criar gatilho
        </Button>
      </div>

      {(triggers.data ?? []).length === 0 ? (
        <EmptyState title="Nenhum gatilho" description="Crie um gatilho para iniciar um funil quando o lead entrar em uma etapa." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(triggers.data ?? []).map((t: any) => (
            <div key={t.id} className="rounded-xl border border-border bg-card p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-xs text-muted-foreground">Inicia: {t.automation_flows?.name ?? "—"}</p>
                </div>
                <Switch
                  checked={t.is_active}
                  onCheckedChange={async (v) => {
                    await toggle({ data: { id: t.id, isActive: v } });
                    refresh();
                  }}
                />
              </div>
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <p>Quando: {TRIGGER_EVENTS.find((e) => e.value === t.event)?.label ?? t.event}</p>
                <p>Pipeline: {t.pipelines?.name ?? "Qualquer"}</p>
                <p>Etapa: {t.pipeline_stages?.name ?? "Qualquer"}</p>
                <p>Aguardar: {formatSeconds(t.delay_seconds)}</p>
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft({
                      id: t.id,
                      flowId: t.flow_id,
                      name: t.name,
                      event: t.event,
                      pipelineId: t.pipeline_id,
                      stageId: t.stage_id,
                      delay: secondsToDelay(t.delay_seconds ?? 0),
                      isActive: t.is_active,
                    })
                  }
                >
                  <Pencil className="mr-2 h-3.5 w-3.5" /> Editar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={async () => {
                    if (!confirm("Excluir gatilho?")) return;
                    await remove({ data: { id: t.id } });
                    refresh();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setDraft(null)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold">Gatilho</h3>
            <div className="mt-4 space-y-3">
              <div>
                <Label>Nome</Label>
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quando</p>
                <div className="mt-2 space-y-3">
                  <div>
                    <Label>Evento</Label>
                    <select
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                      value={draft.event}
                      onChange={(e) => setDraft({ ...draft, event: e.target.value })}
                    >
                      {TRIGGER_EVENTS.map((e) => (
                        <option key={e.value} value={e.value}>
                          {e.label}
                        </option>
                      ))}
                    </select>
                    {eventDef?.hint && <p className="mt-1 text-xs text-muted-foreground">{eventDef.hint}</p>}
                  </div>
                  {eventDef?.needsStage && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Pipeline</Label>
                        <select
                          className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                          value={draft.pipelineId ?? ""}
                          onChange={(e) => setDraft({ ...draft, pipelineId: e.target.value || null, stageId: null })}
                        >
                          <option value="">Qualquer</option>
                          {pipelineList.map((p: any) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      {draft.event !== "pipeline_entered" && (
                        <div>
                          <Label>Etapa</Label>
                          <select
                            className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                            value={draft.stageId ?? ""}
                            onChange={(e) => setDraft({ ...draft, stageId: e.target.value || null })}
                          >
                            <option value="">Qualquer etapa</option>
                            {stagesOf(draft.pipelineId).map((s: any) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-border p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Então</p>
                <div className="mt-2 space-y-3">
                  <div>
                    <Label>Iniciar funil de mensagens</Label>
                    <select
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                      value={draft.flowId}
                      onChange={(e) => setDraft({ ...draft, flowId: e.target.value })}
                    >
                      <option value="">Selecione</option>
                      {(funnels.data ?? []).map((f: any) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Depois de (0 = imediatamente)</Label>
                    <DelayFields value={draft.delay} onChange={(d) => setDraft({ ...draft, delay: d })} />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Switch checked={draft.isActive} onCheckedChange={(v) => setDraft({ ...draft, isActive: v })} />
                <span className="text-sm text-muted-foreground">Gatilho ativo</span>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDraft(null)}>
                Cancelar
              </Button>
              <Button onClick={save}>
                <Save className="mr-2 h-4 w-4" /> Salvar gatilho
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
