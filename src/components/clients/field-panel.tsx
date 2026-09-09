import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addListColumn, createCustomField } from "@/lib/client-fields.functions";
import { BUILTIN_COLUMNS, CURRENCIES, FIELD_TYPES, fieldTypeLabel, type ClientField, type FieldType, type ListColumn } from "@/lib/client-fields";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId: string;
  fields: ClientField[];
  columns: ListColumn[];
};

/** Painel lateral "Campos": criar um novo campo ou adicionar um existente. */
export function FieldPanel({ open, onOpenChange, pipelineId, fields, columns }: Props) {
  const queryClient = useQueryClient();
  const create = useServerFn(createCustomField);
  const addColumn = useServerFn(addListColumn);

  const [tab, setTab] = useState<"new" | "existing">("new");
  const [search, setSearch] = useState("");
  const [type, setType] = useState<FieldType | null>(null);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("BRL");
  const [optionsText, setOptionsText] = useState("");

  const usedFieldIds = new Set(columns.map((c) => c.fieldId).filter(Boolean) as string[]);
  const usedKeys = new Set(columns.map((c) => c.fieldKey).filter(Boolean) as string[]);

  const filteredTypes = useMemo(
    () => FIELD_TYPES.filter((t) => t.label.toLowerCase().includes(search.trim().toLowerCase())),
    [search],
  );
  const filteredFields = useMemo(
    () => fields.filter((f) => f.name.toLowerCase().includes(search.trim().toLowerCase())),
    [fields, search],
  );

  const reset = () => {
    setType(null);
    setName("");
    setOptionsText("");
    setCurrency("BRL");
    setSearch("");
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["list-config", pipelineId] });

  const run = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: () => {
      invalidate();
      reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const submitNew = () => {
    if (!type || !name.trim()) return;
    const config: Record<string, string | string[]> = {};
    if (type === "money") config["currency"] = currency;
    if (type === "select" || type === "multi_select") {
      config["options"] = optionsText.split("\n").map((o) => o.trim()).filter(Boolean);
    }
    run.mutate(async () => {
      await create({ data: { pipelineId, name: name.trim(), type, config, addToList: true } });
      toast.success("Campo criado");
      onOpenChange(false);
    });
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Campos</SheetTitle>
          <SheetDescription>Monte as colunas desta lista sem depender de código.</SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar campos de tarefa" />
          </div>

          <div className="flex gap-1 rounded-lg border p-0.5">
            {([
              ["new", "Criar novo"],
              ["existing", "Adicionar um existente"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn(
                  "flex-1 rounded-md px-3 py-1.5 text-sm transition",
                  tab === key ? "bg-secondary font-medium" : "text-muted-foreground hover:bg-muted/60",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "new" &&
            (type === null ? (
              <div className="grid grid-cols-2 gap-2">
                {filteredTypes.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setType(t.key)}
                    className="rounded-xl border p-3 text-left transition hover:border-primary/40 hover:bg-muted/50"
                  >
                    <p className="text-sm font-medium">{t.label}</p>
                    <p className="text-xs text-muted-foreground">{t.hint}</p>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border p-4">
                <p className="text-sm font-semibold">Criar campo</p>
                <div className="space-y-1.5">
                  <Label>Nome</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Vendas" />
                </div>
                <div className="space-y-1.5">
                  <Label>Tipo</Label>
                  <Input value={fieldTypeLabel(type)} readOnly className="bg-muted/50" />
                </div>
                {type === "money" && (
                  <div className="space-y-1.5">
                    <Label>Formato</Label>
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {(type === "select" || type === "multi_select") && (
                  <div className="space-y-1.5">
                    <Label>Opções (uma por linha)</Label>
                    <textarea
                      rows={4}
                      value={optionsText}
                      onChange={(e) => setOptionsText(e.target.value)}
                      className="w-full rounded-md border bg-background p-2 text-sm"
                      placeholder={"Em teste\nAprovado\nStand by"}
                    />
                  </div>
                )}
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={reset}>Voltar</Button>
                  <Button className="flex-1" disabled={!name.trim() || run.isPending} onClick={submitNew}>
                    Criar campo
                  </Button>
                </div>
              </div>
            ))}

          {tab === "existing" && (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Campos do cliente</p>
                {filteredFields.length === 0 && <p className="text-sm text-muted-foreground">Nenhum campo criado ainda.</p>}
                <ul className="space-y-1">
                  {filteredFields.map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate text-sm">{f.name}</span>
                        <span className="text-xs text-muted-foreground">{fieldTypeLabel(f.type)}</span>
                      </span>
                      {usedFieldIds.has(f.id) ? (
                        <span className="text-xs text-muted-foreground">Na lista</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => run.mutate(() => addColumn({ data: { pipelineId, customFieldId: f.id } }))}
                        >
                          <Plus className="mr-1 h-3.5 w-3.5" /> Adicionar
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Campos da tarefa</p>
                <ul className="space-y-1">
                  {BUILTIN_COLUMNS.filter((c) => c.label.toLowerCase().includes(search.trim().toLowerCase())).map((c) => (
                    <li key={c.key} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                      <span className="text-sm">{c.label}</span>
                      {usedKeys.has(c.key) ? (
                        <span className="text-xs text-muted-foreground">Na lista</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => run.mutate(() => addColumn({ data: { pipelineId, fieldKey: c.key } }))}
                        >
                          <Plus className="mr-1 h-3.5 w-3.5" /> Adicionar
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
