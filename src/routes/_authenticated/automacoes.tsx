import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Trash2, Zap } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, formatDateTime } from "@/components/ui-bits";
import { listAutomations, saveAutomation, deleteAutomation, listEvents, retryEvent } from "@/lib/ops.functions";
import { DEFAULT_STAGES } from "@/lib/pipeline-config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/automacoes")({
  head: () => ({
    meta: [
      { title: "Automações e eventos — Operação Comercial" },
      { name: "description", content: "Regras gatilho → condição → ação para tarefas, notificações, webhooks e eventos de conversão." },
      { property: "og:title", content: "Automações e eventos" },
      { property: "og:description", content: "Automatize follow-ups, alertas e disparo de eventos de conversão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AutomationsPage,
});

const ACTIONS = [
  { type: "create_task", label: "Criar tarefa" },
  { type: "notify", label: "Notificar time" },
  { type: "webhook", label: "Disparar webhook" },
  { type: "send_event", label: "Enviar evento de conversão" },
];

function AutomationsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"rules" | "events">("rules");
  const [name, setName] = useState("");
  const [stageKey, setStageKey] = useState(DEFAULT_STAGES[0]?.key ?? "novo");
  const [actionType, setActionType] = useState("create_task");
  const [actionValue, setActionValue] = useState("");

  const fetchAutomations = useServerFn(listAutomations);
  const save = useServerFn(saveAutomation);
  const remove = useServerFn(deleteAutomation);
  const fetchEvents = useServerFn(listEvents);
  const retry = useServerFn(retryEvent);

  const automations = useQuery({ queryKey: ["automations"], queryFn: () => fetchAutomations() });
  const events = useQuery({ queryKey: ["events"], queryFn: () => fetchEvents({ data: {} }), enabled: tab === "events" });

  const act = (promise: Promise<unknown>, message: string, key: string) =>
    promise
      .then(() => {
        queryClient.invalidateQueries({ queryKey: [key] });
        toast.success(message);
      })
      .catch((e: Error) => toast.error(e.message));

  return (
    <AppShell title="Automações" subtitle="Gatilho → condição → ação, com log de eventos">
      <div className="mb-4 flex gap-2">
        {[
          { key: "rules", label: "Regras" },
          { key: "events", label: "Log de eventos" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as "rules" | "events")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              tab === t.key ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "rules" ? (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <div className="card-soft space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Zap className="h-4 w-4 text-primary" /> Nova automação
            </h2>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Follow-up após no-show" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Quando o lead entrar na etapa</Label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={stageKey}
                onChange={(e) => setStageKey(e.target.value as typeof stageKey)}
              >
                {DEFAULT_STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Ação</Label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={actionType}
                onChange={(e) => setActionType(e.target.value)}
              >
                {ACTIONS.map((a) => (
                  <option key={a.type} value={a.type}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                {actionType === "webhook" ? "URL do webhook" : actionType === "send_event" ? "Nome do evento" : "Texto"}
              </Label>
              <Input value={actionValue} onChange={(e) => setActionValue(e.target.value)} placeholder="Ex.: Ligar para o lead" />
            </div>
            <Button
              className="w-full"
              disabled={name.trim().length < 2}
              onClick={() =>
                act(
                  save({
                    data: {
                      name: name.trim(),
                      triggerType: "stage_entered",
                      triggerValue: stageKey,
                      conditions: [],
                      actions: [{ type: actionType, value: actionValue }],
                      isActive: true,
                    },
                  }),
                  "Automação criada",
                  "automations",
                ).then(() => {
                  setName("");
                  setActionValue("");
                })
              }
            >
              <Plus className="mr-2 h-4 w-4" /> Criar automação
            </Button>
          </div>

          <div className="space-y-3">
            {automations.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
            {automations.data?.length === 0 && (
              <EmptyState title="Nenhuma automação" description="Crie regras para eliminar follow-ups manuais." />
            )}
            {(automations.data ?? []).map((rule: any) => (
              <div key={rule.id} className="card-soft flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{rule.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Etapa <span className="font-medium">{rule.trigger_value}</span> →{" "}
                    {(rule.actions as any[]).map((a) => ACTIONS.find((x) => x.type === a.type)?.label ?? a.type).join(", ")}
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-3">
                  <Switch
                    checked={rule.is_active}
                    onCheckedChange={(v) =>
                      act(
                        save({
                          data: {
                            id: rule.id,
                            name: rule.name,
                            triggerType: rule.trigger_type,
                            triggerValue: rule.trigger_value,
                            conditions: rule.conditions ?? [],
                            actions: rule.actions ?? [],
                            isActive: v,
                          },
                        }),
                        v ? "Automação ativada" : "Automação pausada",
                        "automations",
                      )
                    }
                  />
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => act(remove({ data: { id: rule.id } }), "Automação removida", "automations")}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {events.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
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
              <Button variant="ghost" size="sm" className="ml-auto" onClick={() => act(retry({ data: { id: event.id } }), "Evento reprocessado", "events")}>
                Reprocessar
              </Button>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
