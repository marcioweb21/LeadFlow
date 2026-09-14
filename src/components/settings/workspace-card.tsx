import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Copy, Trash2 } from "lucide-react";
import {
  createInvitation,
  listInvitations,
  revokeInvitation,
  deleteWorkspace,
  leaveWorkspace,
  transferOwnership,
} from "@/lib/workspace.functions";
import { getWorkspace } from "@/lib/org.functions";
import { supabase } from "@/integrations/supabase/client";
import { clearStoredSession } from "@/lib/auth-session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ROLE_OPTIONS = [
  { value: "member", label: "Membro" },
  { value: "manager", label: "Gestor" },
  { value: "admin", label: "Administrador" },
] as const;

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  accepted: "Aceito",
  revoked: "Revogado",
};

/**
 * Convites e exclusão do workspace. As permissões reais (dono/administrador)
 * são validadas no servidor; aqui apenas evitamos oferecer ações inúteis.
 */
export function WorkspaceCard() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<(typeof ROLE_OPTIONS)[number]["value"]>("member");
  const [confirmation, setConfirmation] = useState("");
  const [transferTo, setTransferTo] = useState("");

  const workspace = useQuery({ queryKey: ["workspace"], queryFn: () => getWorkspace() });
  const invitations = useQuery({ queryKey: ["workspace-invitations"], queryFn: () => listInvitations() });

  const isOwner = workspace.data?.workspaceRole === "owner";
  const canInvite = isOwner || workspace.data?.workspaceRole === "admin";
  const orgName = workspace.data?.organization?.name ?? "";

  const invite = useMutation({
    mutationFn: () => createInvitation({ data: { email: email.trim().toLowerCase(), role } }),
    onSuccess: async (result) => {
      setEmail("");
      await queryClient.invalidateQueries({ queryKey: ["workspace-invitations"] });
      const link = `${window.location.origin}/convite/${result.token}`;
      await navigator.clipboard.writeText(link).catch(() => undefined);
      toast.success("Convite criado — link copiado para a área de transferência");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível criar o convite"),
  });

  const revoke = useMutation({
    mutationFn: (id: string) => revokeInvitation({ data: { id } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["workspace-invitations"] });
      toast.success("Convite revogado");
    },
    onError: (error: unknown) => toast.error(error instanceof Error ? error.message : "Falha ao revogar"),
  });

  const otherMembers = (workspace.data?.members ?? []).filter((m) => m.id !== workspace.data?.profile?.id);

  const transfer = useMutation({
    mutationFn: () =>
      transferOwnership({
        data: { workspaceId: workspace.data!.organization!.id, userId: transferTo },
      }),
    onSuccess: async () => {
      setTransferTo("");
      await queryClient.invalidateQueries();
      toast.success("Propriedade transferida");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível transferir a propriedade"),
  });

  const leave = useMutation({
    mutationFn: () => leaveWorkspace({ data: { workspaceId: workspace.data!.organization!.id } }),
    onSuccess: async (result) => {
      await queryClient.cancelQueries();
      queryClient.clear();
      if (result.workspaceId) {
        await navigate({ to: "/inicio", replace: true });
      } else {
        await navigate({ to: "/auth", replace: true });
      }
      toast.success("Você saiu do workspace");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível sair do workspace"),
  });

  const remove = useMutation({
    mutationFn: () =>
      deleteWorkspace({ data: { workspaceId: workspace.data!.organization!.id, confirmation } }),
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut().catch(() => undefined);
      clearStoredSession();
      await navigate({ to: "/auth", replace: true });
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível excluir o workspace"),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Convidar pessoas</CardTitle>
          <CardDescription>
            Quem já tem conta no Lead Flow é apenas adicionado a este workspace. O convite vale só para o
            e-mail informado.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
            <div className="space-y-1">
              <Label htmlFor="invite-email">E-mail</Label>
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="pessoa@empresa.com"
                disabled={!canInvite}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="invite-role">Papel</Label>
              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
                disabled={!canInvite}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button
            onClick={() => invite.mutate()}
            disabled={!canInvite || !email.includes("@") || invite.isPending}
          >
            {invite.isPending ? "Criando…" : "Criar convite"}
          </Button>
          {!canInvite && (
            <p className="text-xs text-muted-foreground">
              Apenas o dono e administradores do workspace podem convidar pessoas.
            </p>
          )}

          <div className="space-y-2 pt-2">
            {(invitations.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum convite criado.</p>
            ) : (
              (invitations.data ?? []).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {STATUS_LABEL[item.status] ?? item.status} · expira em{" "}
                      {new Date(item.expires_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  {item.status === "pending" && canInvite && (
                    <Button variant="ghost" size="sm" onClick={() => revoke.mutate(item.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sua participação</CardTitle>
          <CardDescription>
            Você pode participar de vários workspaces com a mesma conta. Sair remove seu acesso apenas a este.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isOwner && (
            <div className="space-y-1">
              <Label htmlFor="transfer-target">Transferir propriedade para</Label>
              <select
                id="transfer-target"
                value={transferTo}
                onChange={(e) => setTransferTo(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Selecione um membro</option>
                {otherMembers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.full_name || member.email || member.id}
                  </option>
                ))}
              </select>
              <Button
                variant="outline"
                className="mt-2"
                disabled={!transferTo || transfer.isPending}
                onClick={() => transfer.mutate()}
              >
                {transfer.isPending ? "Transferindo…" : "Transferir propriedade"}
              </Button>
            </div>
          )}
          <Button variant="outline" disabled={leave.isPending} onClick={() => leave.mutate()}>
            {leave.isPending ? "Saindo…" : "Sair deste workspace"}
          </Button>
          {isOwner && (
            <p className="text-xs text-muted-foreground">
              Como proprietário único, transfira a propriedade antes de sair.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Excluir workspace</CardTitle>
          <CardDescription>
            Apaga em definitivo leads, conversas, agendamentos, financeiro e todos os demais dados. Não há como
            desfazer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="confirm-name">
              Digite <strong>{orgName}</strong> para confirmar
            </Label>
            <Input
              id="confirm-name"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder={orgName}
              disabled={!isOwner}
            />
          </div>
          <Button
            variant="destructive"
            disabled={!isOwner || confirmation !== orgName || remove.isPending}
            onClick={() => remove.mutate()}
          >
            {remove.isPending ? "Excluindo…" : "Excluir definitivamente"}
          </Button>
          {!isOwner && (
            <p className="text-xs text-muted-foreground">Apenas o dono do workspace pode excluí-lo.</p>
          )}
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Copy className="h-3 w-3" /> Faça uma cópia dos seus dados antes de continuar.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
