import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ListIcon } from "@/components/clients/list-icon";
import { cn } from "@/lib/utils";

export type MoveTarget = { id: string; name: string; icon?: string | null; color?: string | null };

/** Transfere a mesma tarefa para outra lista do cliente (sem duplicar). */
export function MoveTaskDialog({
  open,
  onOpenChange,
  taskTitle,
  currentListName,
  lists,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskTitle: string;
  currentListName: string;
  lists: MoveTarget[];
  pending?: boolean;
  onConfirm: (listId: string) => void;
}) {
  const [selected, setSelected] = useState("");

  useEffect(() => {
    if (open) setSelected("");
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mover tarefa</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <p className="truncate text-sm font-medium">{taskTitle}</p>
          <p className="text-xs text-muted-foreground">Lista atual: {currentListName}</p>

          <div className="space-y-1.5">
            <Label>Mover para</Label>
            <div className="space-y-1.5">
              {lists.length === 0 && <p className="text-sm text-muted-foreground">Não há outra lista neste cliente.</p>}
              {lists.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelected(l.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition hover:bg-muted/60",
                    selected === l.id && "border-primary bg-primary/5",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-full border",
                      selected === l.id && "border-primary bg-primary",
                    )}
                  />
                  <ListIcon name={l.icon} color={l.color} />
                  {l.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!selected || pending} onClick={() => selected && onConfirm(selected)}>
            Mover tarefa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
