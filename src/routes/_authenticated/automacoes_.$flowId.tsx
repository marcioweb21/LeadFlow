import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Settings2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FlowCanvas, type FlowStep } from "@/components/automations/flow-canvas";
import { AddStepMenu } from "@/components/automations/add-step-menu";
import { definitionOf, fallbackDefinition, type StepType } from "@/components/automations/step-catalog";

export const Route = createFileRoute("/_authenticated/automacoes_/$flowId")({
  head: () => ({
    meta: [
      { title: "Construtor de automação | LeadFlow" },
      { name: "description", content: "Monte visualmente o fluxo da automação: gatilho, mensagens, esperas e condições." },
      { property: "og:title", content: "Construtor de automação | LeadFlow" },
      { property: "og:description", content: "Editor visual de fluxos de automação do LeadFlow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FlowBuilderPage,
});

const STATUS_LABEL: Record<string, string> = { draft: "Rascunho", active: "Ativa", paused: "Pausada" };

function FlowBuilderPage() {
  const { flowId } = Route.useParams();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const inFlight = useRef(false);

  const flowQuery = useQuery({
    queryKey: ["automation-flow", flowId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("automation_flows")
        .select("id, name, description, status, trigger_type, category, stop_on_reply, allow_reentry")
        .eq("id", flowId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const stepsQuery = useQuery({
    queryKey: ["automation-steps", flowId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("automation_steps")
        .select("id, name, step_type, position, is_active, description, configuration")
        .eq("automation_id", flowId)
        .order("position", { ascending: true });
      if (error) throw error;
      return (data ?? []) as FlowStep[];
    },
  });

  const steps = stepsQuery.data ?? [];
  const selected = steps.find((s) => s.id === selectedId) ?? null;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["automation-steps", flowId] });

  const addStep = useMutation({
    mutationFn: async (type: StepType) => {
      // proteção contra duplo clique: uma criação por vez
      if (inFlight.current) throw new Error("__duplicate__");
      inFlight.current = true;
      try {
        const def = definitionOf(type);
        const nextPosition = steps.reduce((max, s) => Math.max(max, s.position), 0) + 1;
        const { data, error } = await supabase
          .from("automation_steps")
          .insert({
            automation_id: flowId, // sempre a automação atual
            name: def.defaultName,
            step_type: def.type,
            position: nextPosition,
            description: def.description,
            configuration: def.defaultConfiguration as never,
            is_active: true,
          })
          .select("id, name, step_type, position, is_active, description, configuration")
          .single();
        if (error) throw error;
        return data as FlowStep;
      } finally {
        inFlight.current = false;
      }
    },
    onSuccess: async (step) => {
      await invalidate();
      setSelectedId(step.id);
      toast.success(`${fallbackDefinition(step.step_type).label} adicionada ao fluxo`);
    },
    onError: (e: Error) => {
      if (e.message === "__duplicate__") return;
      toast.error(e.message);
    },
  });

  const updateStep = useMutation({
    mutationFn: async (patch: Partial<FlowStep> & { id: string }) => {
      const { id, ...rest } = patch;
      const { error } = await supabase
        .from("automation_steps")
        .update(rest as never)
        .eq("id", id)
        .eq("automation_id", flowId);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const duplicateStep = useMutation({
    mutationFn: async (step: FlowStep) => {
      const nextPosition = steps.reduce((max, s) => Math.max(max, s.position), 0) + 1;
      const { error } = await supabase.from("automation_steps").insert({
        automation_id: flowId,
        name: `${step.name} (cópia)`,
        step_type: step.step_type,
        position: nextPosition,
        description: step.description,
        configuration: (step.configuration ?? {}) as never,
        is_active: step.is_active ?? true,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await invalidate();
      toast.success("Etapa duplicada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteStep = useMutation({
    mutationFn: async (step: FlowStep) => {
      const { error } = await supabase.from("automation_steps").delete().eq("id", step.id).eq("automation_id", flowId);
      if (error) throw error;
    },
    onSuccess: async (_d, step) => {
      if (selectedId === step.id) setSelectedId(null);
      await invalidate();
      toast.success("Etapa removida");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateFlow = useMutation({
    mutationFn: async (patch: { stop_on_reply?: boolean; allow_reentry?: boolean }) => {
      const { error } = await supabase.from("automation_flows").update(patch).eq("id", flowId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["automation-flow", flowId] });
      toast.success("Regras de saída atualizadas");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const flow = flowQuery.data;

  return (
    <div className="flex h-screen min-h-0 flex-col bg-background">
      {/* Barra superior fixa */}
      <header className="flex shrink-0 items-center gap-4 border-b border-border bg-card px-4 py-3">
        <Link to="/automacoes">
          <Button variant="ghost" size="sm" className="gap-1.5">
            <ArrowLeft className="h-4 w-4" /> Voltar
          </Button>
        </Link>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{flow?.name ?? "Carregando…"}</p>
          <p className="truncate text-xs text-muted-foreground">{flow?.description || "Editor visual de fluxo"}</p>
        </div>
        <Badge variant={flow?.status === "active" ? "default" : "secondary"} className="ml-2">
          {STATUS_LABEL[flow?.status ?? "draft"] ?? "Rascunho"}
        </Badge>
        <div className="ml-auto flex items-center gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Settings2 className="h-4 w-4" /> Regras de saída
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Regras de saída</DialogTitle>
                <DialogDescription>
                  Defina quando o lead deve sair da automação e se pode entrar novamente.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="stop-on-reply">Encerrar quando o lead responder</Label>
                    <p className="text-xs text-muted-foreground">
                      Ao receber uma resposta do lead, os próximos follow-ups são cancelados.
                    </p>
                  </div>
                  <Switch
                    id="stop-on-reply"
                    checked={flow?.stop_on_reply ?? true}
                    disabled={updateFlow.isPending || !flow}
                    onCheckedChange={(v) => updateFlow.mutate({ stop_on_reply: v })}
                  />
                </div>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="allow-reentry">Permitir reentrada</Label>
                    <p className="text-xs text-muted-foreground">
                      O mesmo lead pode ser inscrito novamente se o gatilho ocorrer de novo.
                    </p>
                  </div>
                  <Switch
                    id="allow-reentry"
                    checked={flow?.allow_reentry ?? false}
                    disabled={updateFlow.isPending || !flow}
                    onCheckedChange={(v) => updateFlow.mutate({ allow_reentry: v })}
                  />
                </div>
              </div>
            </DialogContent>
          </Dialog>
          <AddStepMenu onAdd={(type) => addStep.mutate(type)} pending={addStep.isPending} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Canvas */}
        <main className="flex min-h-0 flex-1 flex-col p-4">
          {stepsQuery.isLoading ? (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando fluxo…
            </div>
          ) : (
            <FlowCanvas
              triggerLabel={flow?.trigger_type ? String(flow.trigger_type).replace(/_/g, " ") : "Gatilho manual"}
              steps={steps}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onDuplicate={(s) => duplicateStep.mutate(s)}
              onDelete={(s) => deleteStep.mutate(s)}
              onToggleActive={(s) => updateStep.mutate({ id: s.id, is_active: !(s.is_active ?? true) })}
              footer={
                <AddStepMenu
                  onAdd={(type) => addStep.mutate(type)}
                  pending={addStep.isPending}
                  className="bg-card"
                />
              }
            />
          )}
        </main>

        {/* Painel lateral com rolagem própria */}
        <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-border bg-card p-4 lg:block">
          {selected ? (
            <StepConfigPanel
              key={selected.id}
              step={selected}
              onSave={(patch) => updateStep.mutate({ id: selected.id, ...patch })}
              saving={updateStep.isPending}
            />
          ) : (
            <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
              Selecione uma etapa para configurar
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function StepConfigPanel({
  step,
  onSave,
  saving,
}: {
  step: FlowStep;
  onSave: (patch: Partial<FlowStep>) => void;
  saving: boolean;
}) {
  const def = fallbackDefinition(step.step_type);
  const [name, setName] = useState(step.name);
  const [config, setConfig] = useState<any>(step.configuration ?? {});

  const set = (key: string, value: unknown) => setConfig((c: any) => ({ ...c, [key]: value }));

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${def.tone}`}>
          <def.icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{def.label}</p>
          <p className="text-sm font-medium">Configuração da etapa</p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="step-name">Nome</Label>
        <Input id="step-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>

      {step.step_type === "delay" && (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-2">
            <Label htmlFor="delay-amount">Tempo</Label>
            <Input
              id="delay-amount"
              type="number"
              min={1}
              value={config.amount ?? 5}
              onChange={(e) => set("amount", Number(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label>Unidade</Label>
            <Select value={config.unit ?? "minutes"} onValueChange={(v) => set("unit", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="minutes">Minutos</SelectItem>
                <SelectItem value="hours">Horas</SelectItem>
                <SelectItem value="days">Dias</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {step.step_type === "whatsapp_message" && (
        <div className="space-y-2">
          <Label htmlFor="wpp-body">Mensagem</Label>
          <Textarea id="wpp-body" rows={5} value={config.body ?? ""} onChange={(e) => set("body", e.target.value)} />
        </div>
      )}

      {["whatsapp_audio", "whatsapp_image", "whatsapp_video", "whatsapp_file"].includes(step.step_type) && (
        <div className="space-y-2">
          <Label htmlFor="media-url">URL da mídia</Label>
          <Input id="media-url" value={config.url ?? ""} onChange={(e) => set("url", e.target.value)} />
        </div>
      )}

      {step.step_type === "condition" && (
        <div className="space-y-2">
          <Label htmlFor="cond-field">Campo</Label>
          <Input id="cond-field" value={config.field ?? ""} onChange={(e) => set("field", e.target.value)} />
          <Label htmlFor="cond-value">Valor</Label>
          <Input id="cond-value" value={config.value ?? ""} onChange={(e) => set("value", e.target.value)} />
          <p className="text-xs text-muted-foreground">Esta etapa possui duas saídas: SIM e NÃO.</p>
        </div>
      )}

      {(step.step_type === "add_tag" || step.step_type === "remove_tag") && (
        <div className="space-y-2">
          <Label htmlFor="tag">Tag</Label>
          <Input id="tag" value={config.tag ?? ""} onChange={(e) => set("tag", e.target.value)} />
        </div>
      )}

      {step.step_type === "update_field" && (
        <div className="space-y-2">
          <Label htmlFor="uf-field">Campo</Label>
          <Input id="uf-field" value={config.field ?? ""} onChange={(e) => set("field", e.target.value)} />
          <Label htmlFor="uf-value">Novo valor</Label>
          <Input id="uf-value" value={config.value ?? ""} onChange={(e) => set("value", e.target.value)} />
        </div>
      )}

      {step.step_type === "task" && (
        <div className="space-y-2">
          <Label htmlFor="task-title">Título da tarefa</Label>
          <Input id="task-title" value={config.title ?? ""} onChange={(e) => set("title", e.target.value)} />
        </div>
      )}

      {step.step_type === "notification" && (
        <div className="space-y-2">
          <Label htmlFor="notif">Mensagem da notificação</Label>
          <Textarea id="notif" rows={3} value={config.message ?? ""} onChange={(e) => set("message", e.target.value)} />
        </div>
      )}

      {step.step_type === "end" && (
        <p className="text-sm text-muted-foreground">Esta etapa finaliza o fluxo para o lead.</p>
      )}

      <Button className="w-full" disabled={saving} onClick={() => onSave({ name, configuration: config })}>
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Salvar etapa
      </Button>
    </div>
  );
}
