import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Building2, Check, ChevronsUpDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { createWorkspace, switchWorkspace } from "@/lib/org.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface WorkspaceOption {
  id: string;
  name: string;
  slug?: string;
  logoUrl?: string | null;
  role?: string;
}

export interface WorkspaceSwitcherProps {
  current: { id: string; name: string };
  workspaces: WorkspaceOption[];
  className?: string;
}

const ROLE_LABEL: Record<string, string> = {
  owner: "Dono",
  admin: "Administrador",
  manager: "Gerente",
  member: "Membro",
};

/**
 * Seletor de workspace. A troca é validada no backend (membership + RLS);
 * aqui apenas trocamos o contexto e limpamos todo o cache de dados para que
 * nenhum registro do workspace anterior permaneça em tela.
 */
export function WorkspaceSwitcher({ current, workspaces, className }: WorkspaceSwitcherProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const resetContext = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await navigate({ to: "/dashboard", replace: true });
  };

  const switchTo = useMutation({
    mutationFn: (workspaceId: string) => switchWorkspace({ data: { workspaceId } }),
    onSuccess: async () => {
      await resetContext();
      toast.success("Workspace alterado");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível trocar de workspace"),
  });

  const create = useMutation({
    mutationFn: () => createWorkspace({ data: { name: name.trim() } }),
    onSuccess: async () => {
      setCreating(false);
      setName("");
      await resetContext();
      toast.success("Workspace criado");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível criar o workspace"),
  });

  const list = workspaces.length > 0 ? workspaces : [{ id: current.id, name: current.name }];
  const busy = switchTo.isPending || create.isPending;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            disabled={busy}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg border border-sidebar-border bg-background/60 px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent/60 disabled:opacity-60",
              className,
            )}
          >
            <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium">{current.name}</span>
            <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground">
            Workspaces
          </DropdownMenuLabel>
          {list.map((w) => (
            <DropdownMenuItem
              key={w.id}
              onSelect={() => {
                if (w.id === current.id) return;
                switchTo.mutate(w.id);
              }}
              className="gap-2"
            >
              <Check className={cn("h-4 w-4 shrink-0", w.id === current.id ? "opacity-100" : "opacity-0")} />
              <span className="truncate">{w.name}</span>
              {w.role && (
                <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">
                  {ROLE_LABEL[w.role] ?? w.role}
                </span>
              )}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreating(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Criar workspace
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar workspace</DialogTitle>
            <DialogDescription>
              O novo workspace começa vazio e isolado. Nenhum dado é copiado do workspace atual.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="workspace-name">Nome</Label>
            <Input
              id="workspace-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Cliente A"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)} disabled={create.isPending}>
              Cancelar
            </Button>
            <Button onClick={() => create.mutate()} disabled={name.trim().length < 2 || create.isPending}>
              {create.isPending ? "Criando…" : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
