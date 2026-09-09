import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Duplicar lista: somente estrutura (colunas, campos e status) ou com tarefas. */
export function DuplicateListDialog({
  open,
  onOpenChange,
  listName,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listName: string;
  pending?: boolean;
  onConfirm: (withTasks: boolean) => void;
}) {
  const [withTasks, setWithTasks] = useState(false);

  const option = (value: boolean, title: string, description: string) => (
    <button
      key={title}
      onClick={() => setWithTasks(value)}
      className={cn(
        "w-full rounded-xl border p-3 text-left transition",
        withTasks === value ? "border-primary/50 bg-primary/5" : "hover:bg-muted/50",
      )}
    >
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Duplicar lista</DialogTitle>
          <DialogDescription>{listName}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {option(false, "Somente estrutura", "Colunas, campos, status e configurações — sem tarefas.")}
          {option(true, "Estrutura + tarefas", "Duplica também as tarefas ativas da lista.")}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={pending} onClick={() => onConfirm(withTasks)}>Duplicar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
