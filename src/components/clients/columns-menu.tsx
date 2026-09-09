import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Columns3, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { removeListColumn, setColumnVisibility } from "@/lib/client-fields.functions";
import { fieldTypeLabel, type ListColumn } from "@/lib/client-fields";

/** Popover "Colunas": ativa, oculta ou remove colunas da lista. */
export function ColumnsMenu({ pipelineId, columns }: { pipelineId: string; columns: ListColumn[] }) {
  const queryClient = useQueryClient();
  const toggle = useServerFn(setColumnVisibility);
  const drop = useServerFn(removeListColumn);

  const run = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["list-config", pipelineId] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const visible = columns.filter((c) => c.visible);
  const hidden = columns.filter((c) => !c.visible);

  const row = (c: ListColumn) => (
    <li key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{c.name}</span>
        {c.source === "custom" && <span className="text-[11px] text-muted-foreground">{fieldTypeLabel(String(c.type))}</span>}
      </span>
      <Switch checked={c.visible} onCheckedChange={(v) => run.mutate(() => toggle({ data: { columnId: c.id, visible: v } }))} />
      <Button
        size="icon"
        variant="ghost"
        className="h-7 w-7 text-muted-foreground hover:text-destructive"
        title="Remover coluna da lista"
        onClick={() => run.mutate(() => drop({ data: { columnId: c.id } }))}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </li>
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline">
          <Columns3 className="mr-1.5 h-4 w-4" /> Colunas
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-2">
        <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Colunas visíveis</p>
        <ul>{visible.map(row)}</ul>
        {hidden.length > 0 && (
          <>
            <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Colunas ocultas</p>
            <ul>{hidden.map(row)}</ul>
          </>
        )}
        {columns.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Nenhuma coluna configurada.</p>}
      </PopoverContent>
    </Popover>
  );
}
