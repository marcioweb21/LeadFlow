import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Check, ChevronsUpDown, Mail, Plus } from "lucide-react";
import { toast } from "sonner";
import { createWorkspace, switchWorkspace } from "@/lib/org.functions";
import { amIPlatformAdmin } from "@/lib/platform.functions";
import { acceptInvitation, declineInvitation, listMyInvitations } from "@/lib/workspace.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type WorkspaceOption = { id: string; name: string; logoUrl: string | null; role: string };

const ROLE_LABEL: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  manager: "Gestor",
  member: "Membro",
};

export interface WorkspaceSwitcherProps {
  workspaces: WorkspaceOption[];
  activeId: string | null;
  collapsed?: boolean;
}

/**
 * Seletor de workspace. Trocar de workspace troca o contexto de dados no
 * servidor (perfil.organization_id) e limpa todo o cache do cliente.
 */
export function WorkspaceSwitcher({ workspaces, activeId, collapsed = false }: WorkspaceSwitcherProps) {
  const queryClient = useQueryClient();
  const [invitesOpen, setInvitesOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");

  const active = workspaces.find((w) => w.id === activeId) ?? null;

  // Criar organização é exclusivo da administração da plataforma (validado no servidor).
  const platform = useQuery({
    queryKey: ["am-i-platform-admin"],
    queryFn: () => amIPlatformAdmin(),
    staleTime: 5 * 60_000,
  });
  const canCreate = platform.data?.platformAdmin === true;

  const invites = useQuery({
    queryKey: ["my-invitations"],
    queryFn: () => listMyInvitations(),
    staleTime: 60_000,
  });

  const resetContext = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await queryClient.invalidateQueries();
  };

  const change = useMutation({
    mutationFn: (workspaceId: string) => switchWorkspace({ data: { workspaceId } }),
    onSuccess: async () => {
      await resetContext();
      toast.success("Workspace alterado");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível trocar de workspace"),
  });

  const accept = useMutation({
    mutationFn: (token: string) => acceptInvitation({ data: { token } }),
    onSuccess: async () => {
      setInvitesOpen(false);
      await resetContext();
      toast.success("Convite aceito");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível aceitar o convite"),
  });

  const decline = useMutation({
    mutationFn: (token: string) => declineInvitation({ data: { token } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["my-invitations"] });
      toast.success("Convite recusado");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível recusar o convite"),
  });

  const create = useMutation({
    mutationFn: (name: string) => createWorkspace({ data: { name } }),
    onSuccess: async () => {
      setCreateOpen(false);
      setNewName("");
      await resetContext();
      toast.success("Organização criada. Você já está nela.");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível criar a organização"),
  });

  const pending = invites.data ?? [];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(
              "flex w-full items-center gap-2 rounded-lg border border-sidebar-border bg-background/40 px-3 py-2 text-left text-sm transition-colors hover:bg-sidebar-accent/60",
              collapsed && "justify-center px-2",
            )}
            aria-label="Trocar de workspace"
          >
            {active?.logoUrl ? (
              <img src={active.logoUrl} alt="" className="h-6 w-6 shrink-0 rounded object-cover" />
            ) : (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary/10 text-primary">
                <Building2 className="h-3.5 w-3.5" />
              </span>
            )}
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-tight">{active?.name ?? "Selecionar"}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {active ? (ROLE_LABEL[active.role] ?? active.role) : "Nenhum workspace"}
                  </span>
                </span>
                {pending.length > 0 && (
                  <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                    {pending.length}
                  </span>
                )}
                <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Workspaces
          </DropdownMenuLabel>
          {workspaces.map((workspace) => (
            <DropdownMenuItem
              key={workspace.id}
              onSelect={() => {
                if (workspace.id !== activeId) change.mutate(workspace.id);
              }}
              className="gap-2"
            >
              <Check className={cn("h-4 w-4", workspace.id === activeId ? "text-primary" : "opacity-0")} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{workspace.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {ROLE_LABEL[workspace.role] ?? workspace.role}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {canCreate && (
            <DropdownMenuItem onSelect={() => setCreateOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Criar nova organização
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setInvitesOpen(true)} className="gap-2">
            <Mail className="h-4 w-4" /> Entrar com convite
            {pending.length > 0 && (
              <span className="ml-auto rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                {pending.length}
              </span>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar nova organização</DialogTitle>
            <DialogDescription>
              Cada organização é uma empresa separada, com dados, equipe e funil próprios. Você entra nela como
              proprietário e pode ativar o FlowClean nela pela tela de sistemas.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim().length >= 2) create.mutate(newName.trim());
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="new-org-name">Nome da organização</Label>
              <Input
                id="new-org-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex.: Limpeza Express"
                maxLength={80}
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={newName.trim().length < 2 || create.isPending}>
                {create.isPending ? "Criando…" : "Criar organização"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={invitesOpen} onOpenChange={setInvitesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convites recebidos</DialogTitle>
            <DialogDescription>
              Convites enviados para o e-mail da sua conta aparecem aqui.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {pending.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum convite pendente.</p>
            ) : (
              pending.map((invite) => (
                <div key={invite.id} className="flex items-center gap-3 rounded-lg border p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{invite.workspaceName}</p>
                    <p className="text-xs text-muted-foreground">
                      {ROLE_LABEL[invite.role] ?? invite.role} · expira em{" "}
                      {new Date(invite.expiresAt).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => decline.mutate(invite.token)}>
                    Recusar
                  </Button>
                  <Button size="sm" onClick={() => accept.mutate(invite.token)} disabled={accept.isPending}>
                    Aceitar
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
