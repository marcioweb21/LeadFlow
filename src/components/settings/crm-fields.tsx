import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CRM_FIELD_TYPES,
  listCrmFields,
  saveCrmField,
  deleteCrmField,
  reorderCrmFields,
  type CrmField,
  type CrmFieldType,
} from "@/lib/crm-fields.functions";

/** Campos personalizados que aparecem no cadastro de leads do workspace. */
export function CrmFieldsCard() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [type, setType] = useState<CrmFieldType>("text");
  const [options, setOptions] = useState("");

  const fetchFields = useServerFn(listCrmFields);
  const save = useServerFn(saveCrmField);
  const remove = useServerFn(deleteCrmField);
  const reorder = useServerFn(reorderCrmFields);

  const { data } = useQuery({ queryKey: ["crm-fields"], queryFn: () => fetchFields() });
  const fields = data ?? [];
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["crm-fields"] });

  const createMutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          name,
          type,
          options: options
            .split(",")
            .map((o) => o.trim())
            .filter(Boolean),
          required: false,
          hidden: false,
        },
      }),
    onSuccess: async () => {
      setName("");
      setOptions("");
      await invalidate();
      toast.success("Campo criado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: (field: CrmField) =>
      save({
        data: {
          id: field.id,
          name: field.name,
          type: field.type,
          options: field.options,
          required: field.required,
          hidden: field.hidden,
        },
      }),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Campo removido");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => reorder({ data: { ids } }),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const move = (index: number, delta: number) => {
    const next = [...fields];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    reorderMutation.mutate(next.map((f) => f.id));
  };

  const needsOptions = type === "select" || type === "multi_select";

  return (
    <div className="card-soft space-y-5 p-5">
      <div>
        <h2 className="text-sm font-semibold">Campos do CRM</h2>
        <p className="text-sm text-muted-foreground">
          Crie campos próprios do seu negócio para o cadastro de leads. Eles valem apenas para este workspace.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
        <div className="space-y-1.5">
          <Label className="text-xs">Nome do campo</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Tipo de imóvel" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Tipo</Label>
          <Select value={type} onValueChange={(v) => setType(v as CrmFieldType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CRM_FIELD_TYPES.map((t) => (
                <SelectItem key={t.key} value={t.key}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <Button
            disabled={name.trim().length === 0 || createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            <Plus className="mr-2 h-4 w-4" />
            Adicionar
          </Button>
        </div>
        {needsOptions && (
          <div className="space-y-1.5 sm:col-span-3">
            <Label className="text-xs">Opções (separadas por vírgula)</Label>
            <Input value={options} onChange={(e) => setOptions(e.target.value)} placeholder="Casa, Apartamento, Terreno" />
          </div>
        )}
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Nenhum campo personalizado ainda.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {fields.map((f, index) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="flex flex-col">
                <button
                  className="text-muted-foreground hover:text-foreground"
                  onClick={() => move(index, -1)}
                  aria-label="Mover para cima"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  className="text-muted-foreground hover:text-foreground"
                  onClick={() => move(index, 1)}
                  aria-label="Mover para baixo"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{f.name}</p>
                <p className="text-xs text-muted-foreground">
                  {CRM_FIELD_TYPES.find((t) => t.key === f.type)?.label}
                  {f.options.length > 0 ? ` · ${f.options.join(", ")}` : ""}
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch
                  checked={f.required}
                  onCheckedChange={(v) => updateMutation.mutate({ ...f, required: v })}
                />
                Obrigatório
              </label>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={!f.hidden} onCheckedChange={(v) => updateMutation.mutate({ ...f, hidden: !v })} />
                Visível
              </label>
              <button
                className="text-muted-foreground hover:text-destructive"
                onClick={() => removeMutation.mutate(f.id)}
                aria-label={`Remover ${f.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
