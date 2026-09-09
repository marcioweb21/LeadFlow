import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Archive, GripVertical, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createColumn, getPipelineBoard, reorderColumns, updateColumn } from "@/lib/clients.functions";
import { LIST_COLORS } from "@/lib/client-workspace";
import { cn } from "@/lib/utils";

/** Gerencia os status (colunas do quadro) de uma lista: criar, renomear, cor, ordem e arquivo. */
export function StatusManager({
  open,
  onOpenChange,
  pipelineId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId: string;
}) {
  const queryClient = useQueryClient();
  const fetchBoard = useServerFn(getPipelineBoard);
  const create = useServerFn(createColumn);
  const patch = useServerFn(updateColumn);
  const reorder = useServerFn(reorderColumns);

  const [name, setName] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);

  const board = useQuery({
    queryKey: ["client-board", pipelineId],
    queryFn: () => fetchBoard({ data: { pipelineId } }),
    enabled: open,
  });

  const run = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-board", pipelineId] });
      queryClient.invalidateQueries({ queryKey: ["list-config", pipelineId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statuses = board.data?.columns ?? [];

  const onDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return setDragId(null);
    const ids = statuses.map((s) => s.id).filter((id) => id !== dragId);
    ids.splice(statuses.findIndex((s) => s.id === targetId), 0, dragId);
    run.mutate(() => reorder({ data: { ids } }));
    setDragId(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Status da lista</DialogTitle>
          <DialogDescription>Cada lista tem os próprios status. Arraste para reordenar.</DialogDescription>
        </DialogHeader>

        <ul className="space-y-2">
          {statuses.map((s) => (
            <li
              key={s.id}
              draggable
              onDragStart={() => setDragId(s.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDrop(s.id)}
              className="flex items-center gap-2 rounded-lg border p-2"
            >
              <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground/60" />
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: s.color ?? "#64748b" }} />
              <Input
                defaultValue={s.name}
                className="h-8 flex-1 border-none bg-transparent"
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value && value !== s.name) run.mutate(() => patch({ data: { columnId: s.id, patch: { name: value } } }));
                }}
              />
              <div className="flex gap-1">
                {LIST_COLORS.slice(0, 6).map((color) => (
                  <button
                    key={color}
                    title="Alterar cor"
                    className={cn("h-4 w-4 rounded-full border", s.color === color && "ring-2 ring-offset-1 ring-primary")}
                    style={{ background: color }}
                    onClick={() => run.mutate(() => patch({ data: { columnId: s.id, patch: { color } } }))}
                  />
                ))}
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                title="Arquivar status"
                onClick={() => run.mutate(() => patch({ data: { columnId: s.id, patch: { archived_at: new Date().toISOString() } } }))}
              >
                <Archive className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
          {statuses.length === 0 && <p className="text-sm text-muted-foreground">Nenhum status ativo nesta lista.</p>}
        </ul>

        <form
          className="flex gap-2 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            run.mutate(() => create({ data: { pipelineId, name: name.trim() } }));
            setName("");
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Novo status (ex.: Em teste)" />
          <Button type="submit" variant="outline">
            <Plus className="mr-1.5 h-4 w-4" /> Criar
          </Button>
        </form>

        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <RotateCcw className="h-3.5 w-3.5" /> Status arquivados deixam de aparecer no quadro e na tabela.
        </p>
      </DialogContent>
    </Dialog>
  );
}
