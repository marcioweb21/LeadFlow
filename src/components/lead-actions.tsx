import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { workspaceQuery } from "@/components/app-shell";
import { formatCurrency } from "@/components/ui-bits";
import { deleteLead, updateLead } from "@/lib/crm.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

/** Somente administradores podem excluir leads. */
export function useIsAdmin() {
  const workspace = useQuery(workspaceQuery);
  return workspace.data?.role === "admin";
}

export function DeleteLeadButton({
  leadId,
  leadName,
  onDeleted,
  variant = "icon",
  className,
}: {
  leadId: string;
  leadName?: string | null;
  onDeleted?: () => void;
  variant?: "icon" | "button";
  className?: string;
}) {
  const isAdmin = useIsAdmin();
  const queryClient = useQueryClient();
  const remove = useServerFn(deleteLead);
  const [open, setOpen] = useState(false);

  const mutation = useMutation({
    mutationFn: () => remove({ data: { id: leadId } }),
    onSuccess: () => {
      toast.success("Lead excluído definitivamente");
      setOpen(false);
      queryClient.invalidateQueries();
      onDeleted?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!isAdmin) return null;

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          aria-label="Excluir lead"
          title="Excluir lead"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          className={cn("rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive", className)}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          className={cn("text-destructive hover:bg-destructive/10 hover:text-destructive", className)}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
        >
          <Trash2 className="mr-1.5 h-4 w-4" /> Excluir lead
        </Button>
      )}

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {leadName ?? "este lead"}?</AlertDialogTitle>
            <AlertDialogDescription>
              A exclusão remove tarefas, atividades, agendamentos, conversões e mensagens vinculadas. Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={mutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                mutation.mutate();
              }}
            >
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Valor da negociação editável direto no card/drawer do lead. */
export function DealValueField({ leadId, value, className }: { leadId: string; value: number | null | undefined; className?: string }) {
  const queryClient = useQueryClient();
  const update = useServerFn(updateLead);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value != null ? String(value) : "");

  const mutation = useMutation({
    mutationFn: () =>
      update({ data: { id: leadId, patch: { deal_value: draft.trim() === "" ? null : Number(draft.replace(",", ".")) } } }),
    onSuccess: () => {
      toast.success("Valor atualizado");
      setEditing(false);
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!editing) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setDraft(value != null ? String(value) : "");
          setEditing(true);
        }}
        className={cn("group inline-flex items-center gap-1.5 text-sm font-medium hover:text-primary", className)}
        title="Editar valor da negociação"
      >
        {value ? formatCurrency(value) : "Definir valor"}
        <Pencil className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
      </button>
    );
  }

  return (
    <div className={cn("flex items-center gap-1.5", className)} onClick={(e) => e.stopPropagation()}>
      <Input
        autoFocus
        type="number"
        min={0}
        step="0.01"
        className="h-8 w-32"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") mutation.mutate();
          if (e.key === "Escape") setEditing(false);
        }}
      />
      <Button size="sm" className="h-8" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
        OK
      </Button>
      <Button size="sm" variant="ghost" className="h-8" onClick={() => setEditing(false)}>
        Cancelar
      </Button>
    </div>
  );
}

/** Intervenção manual: pausa as automações e marca o SDR como responsável pelo atendimento. */
export function TakeOverButton({ leadId, className }: { leadId: string; className?: string }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { pauseLeadAutomations } = await import("@/lib/automations.functions");
          await pauseLeadAutomations({ data: { leadId, takeover: true } });
          toast.success("Automações pausadas — você assumiu o atendimento");
          queryClient.invalidateQueries();
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
      Assumir atendimento
    </Button>
  );
}
