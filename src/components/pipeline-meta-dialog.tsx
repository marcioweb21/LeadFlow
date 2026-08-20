import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Settings, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { listPipelineMetaEvents, savePipelineMetaEvent, deletePipelineMetaEvent } from "@/lib/pipeline-meta.functions";
import { META_EVENTS, VALUE_MODE_LABEL, isMonetaryEvent, type ValueMode } from "@/lib/meta-events";

type Config = {
  id: string;
  stage_id: string;
  event_name: string;
  is_active: boolean;
  value_mode: ValueMode;
  fixed_value: number | null;
  currency: string;
};

/**
 * ⚙️ Eventos de Conversão da Pipeline.
 * Cada etapa pode disparar um evento Meta; a deduplicação é garantida no servidor.
 */
export function PipelineMetaDialog({ pipelineId }: { pipelineId: string | null }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const fetchConfig = useServerFn(listPipelineMetaEvents);
  const save = useServerFn(savePipelineMetaEvent);
  const remove = useServerFn(deletePipelineMetaEvent);

  const query = useQuery({
    queryKey: ["pipeline-meta-events", pipelineId],
    queryFn: () => fetchConfig({ data: { pipelineId: pipelineId! } }),
    enabled: open && Boolean(pipelineId),
  });

  const saveMutation = useMutation({
    mutationFn: (vars: Parameters<typeof savePipelineMetaEvent>[0] extends never ? never : any) => save({ data: vars }),
    onSuccess: () => {
      toast.success("Configuração salva");
      queryClient.invalidateQueries({ queryKey: ["pipeline-meta-events", pipelineId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => {
      toast.success("Evento removido");
      queryClient.invalidateQueries({ queryKey: ["pipeline-meta-events", pipelineId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stages = query.data?.stages ?? [];
  const configs = (query.data?.configs ?? []) as Config[];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={!pipelineId}>
          <Settings className="mr-2 h-4 w-4" /> Eventos de conversão
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Eventos de conversão da pipeline</DialogTitle>
          <DialogDescription>
            Defina quais etapas representam conversão e qual evento Meta é enviado ao entrar nelas. Cada evento é enviado uma única vez por lead e etapa.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {stages.map((stage: any) => {
            const config = configs.find((c) => c.stage_id === stage.id) ?? null;
            return (
              <StageRow
                key={stage.id}
                stage={stage}
                config={config}
                onSave={(payload) => saveMutation.mutate({ ...payload, pipelineId, stageId: stage.id, id: config?.id })}
                onDelete={config ? () => deleteMutation.mutate(config.id) : undefined}
              />
            );
          })}
          {query.isLoading && <p className="text-sm text-muted-foreground">Carregando etapas…</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StageRow({
  stage,
  config,
  onSave,
  onDelete,
}: {
  stage: { id: string; name: string };
  config: Config | null;
  onSave: (payload: { eventName: string; isActive: boolean; valueMode: ValueMode; fixedValue: number | null; currency: string }) => void;
  onDelete?: (() => void) | undefined;
}) {
  const [eventName, setEventName] = useState(config?.event_name ?? "");
  const [isActive, setIsActive] = useState(config?.is_active ?? true);
  const [valueMode, setValueMode] = useState<ValueMode>(config?.value_mode ?? "none");
  const [fixedValue, setFixedValue] = useState(config?.fixed_value != null ? String(config.fixed_value) : "");

  const monetary = isMonetaryEvent(eventName);

  return (
    <div className="rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-32 flex-1 text-sm font-medium">{stage.name}</p>
        <Select value={eventName || "none"} onValueChange={(v) => setEventName(v === "none" ? "" : v)}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Sem conversão" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Sem conversão</SelectItem>
            {META_EVENTS.map((e) => (
              <SelectItem key={e.name} value={e.name}>
                {e.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Switch checked={isActive} onCheckedChange={setIsActive} disabled={!eventName} />
          <span className="text-xs text-muted-foreground">Ativo</span>
        </div>
      </div>

      {eventName && monetary && (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <Label className="text-xs">Valor enviado</Label>
            <Select value={valueMode} onValueChange={(v) => setValueMode(v as ValueMode)}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(VALUE_MODE_LABEL) as ValueMode[]).map((m) => (
                  <SelectItem key={m} value={m}>
                    {VALUE_MODE_LABEL[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {valueMode === "fixed" && (
            <div>
              <Label className="text-xs">Valor fixo (BRL)</Label>
              <Input className="w-36" value={fixedValue} onChange={(e) => setFixedValue(e.target.value.replace(/[^\d.]/g, ""))} />
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          disabled={!eventName}
          onClick={() =>
            onSave({
              eventName,
              isActive,
              valueMode: monetary ? valueMode : "none",
              fixedValue: fixedValue ? Number(fixedValue) : null,
              currency: "BRL",
            })
          }
        >
          Salvar
        </Button>
        {onDelete && (
          <Button size="sm" variant="ghost" onClick={onDelete}>
            <Trash2 className="mr-2 h-4 w-4" /> Remover
          </Button>
        )}
      </div>
    </div>
  );
}
