import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Copy, ShieldCheck, Trash2 } from "lucide-react";
import { AppShell, workspaceQuery } from "@/components/app-shell";
import { StageBadge } from "@/components/ui-bits";
import { updateOrganization, clearDemoData } from "@/lib/org.functions";
import { listLossReasons } from "@/lib/crm.functions";
import {
  createStage,
  updateStage,
  reorderStages,
  deleteStage,
  createLossReason,
  deleteLossReason,
  listTeam,
  setMemberRole,
  inviteMember,
  removeMember,
  updateMyProfile,
} from "@/lib/settings.functions";
import { STAGE_DOT } from "@/lib/pipeline-config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RolePermissionsCard } from "@/components/settings/role-permissions";
import { MemberAccessDialog } from "@/components/settings/member-access-dialog";
import { resetMemberModuleAccess, setMemberModuleAccess } from "@/lib/access.functions";
import type { AssignableRole } from "@/lib/access-control";
import { CrmFieldsCard } from "@/components/settings/crm-fields";
import { WorkspaceCard } from "@/components/settings/workspace-card";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { NotificationSettingsCard } from "@/components/settings/notification-settings";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — Operação Comercial" },
      {
        name: "description",
        content: "Gerencie organização, time e papéis, etapas do funil, motivos de perda e dados de demonstração.",
      },
      { property: "og:title", content: "Configurações" },
      { property: "og:description", content: "Organização, time, funil e motivos de perda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

const ROLES: { value: AssignableRole; label: string }[] = [
  { value: "admin", label: "Administrador" },
  { value: "ceo", label: "CEO" },
  { value: "manager", label: "Gestor" },
  { value: "closer", label: "Closer" },
  { value: "sdr", label: "SDR" },
  { value: "viewer", label: "Visualizador" },
];

const roleLabel = (role: string | null) => ROLES.find((r) => r.value === role)?.label ?? "Sem papel";

const COLORS = Object.keys(STAGE_DOT);

function SettingsPage() {
  return (
    <AppShell title="Configurações" subtitle="Organização, time, funil e dados da operação.">
      <Tabs defaultValue="org" className="space-y-5">
        <TabsList>
          <TabsTrigger value="org">Organização</TabsTrigger>
          <TabsTrigger value="team">Time e papéis</TabsTrigger>
          <TabsTrigger value="workspace">Workspace</TabsTrigger>
          <TabsTrigger value="perms">Permissões</TabsTrigger>
          <TabsTrigger value="notifications">Notificações</TabsTrigger>
          <TabsTrigger value="crm-fields">Campos do CRM</TabsTrigger>
          <TabsTrigger value="funnel">Funil</TabsTrigger>
          <TabsTrigger value="loss">Motivos de perda</TabsTrigger>
          <TabsTrigger value="data">Dados</TabsTrigger>
        </TabsList>

        <TabsContent value="org" className="grid gap-6 lg:grid-cols-2">
          <OrgCard />
          <ProfileCard />
        </TabsContent>
        <TabsContent value="team">
          <TeamCard />
        </TabsContent>
        <TabsContent value="workspace">
          <WorkspaceCard />
        </TabsContent>
        <TabsContent value="perms">
          <RolePermissionsCard />
        </TabsContent>
        <TabsContent value="crm-fields">
          <CrmFieldsCard />
        </TabsContent>
        <TabsContent value="notifications">
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
              <div>
                <p className="text-sm font-medium">Suas notificações</p>
                <p className="text-xs text-muted-foreground">Abra o sino para ver os avisos recentes.</p>
              </div>
              <NotificationBell />
            </div>
            <NotificationSettingsCard />
          </div>
        </TabsContent>
        <TabsContent value="funnel">
          <StagesCard />
        </TabsContent>
        <TabsContent value="loss">
          <LossReasonsCard />
        </TabsContent>
        <TabsContent value="data">
          <DemoDataCard />
        </TabsContent>
      </Tabs>

    </AppShell>
  );
}

function OrgCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery(workspaceQuery);
  const update = useServerFn(updateOrganization);
  const [name, setName] = useState("");

  const save = useMutation({
    mutationFn: () => update({ data: { name } }),
    onSuccess: () => {
      toast.success("Organização atualizada");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="card-soft space-y-3 p-5">
      <p className="text-sm font-semibold">Organização</p>
      <div className="space-y-1.5">
        <Label>Nome da agência</Label>
        <Input value={name || data?.organization?.name || ""} onChange={(e) => setName(e.target.value)} />
      </div>
      <Button size="sm" disabled={name.trim().length < 2 || save.isPending} onClick={() => save.mutate()}>
        Salvar
      </Button>
      <p className="text-xs text-muted-foreground">Seu papel: {data?.role ?? "—"}</p>
    </div>
  );
}

function ProfileCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery(workspaceQuery);
  const update = useServerFn(updateMyProfile);
  const [fullName, setFullName] = useState("");

  const save = useMutation({
    mutationFn: () => update({ data: { fullName } }),
    onSuccess: () => {
      toast.success("Perfil atualizado");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="card-soft space-y-3 p-5">
      <p className="text-sm font-semibold">Meu perfil</p>
      <div className="space-y-1.5">
        <Label>Nome completo</Label>
        <Input value={fullName || data?.profile?.full_name || ""} onChange={(e) => setFullName(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>E-mail</Label>
        <Input value={data?.profile?.email ?? ""} disabled />
      </div>
      <Button size="sm" disabled={fullName.trim().length < 2 || save.isPending} onClick={() => save.mutate()}>
        Salvar
      </Button>
    </div>
  );
}

function TeamCard() {
  const queryClient = useQueryClient();
  const list = useServerFn(listTeam);
  const setRole = useServerFn(setMemberRole);
  const invite = useServerFn(inviteMember);
  const remove = useServerFn(removeMember);
  const { data } = useQuery({ queryKey: ["team"], queryFn: () => list() });
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRoleValue] = useState<AssignableRole>("sdr");
  const [password, setPassword] = useState("");
  const [credentials, setCredentials] = useState<{ email: string; password: string | null; existing: boolean } | null>(
    null,
  );
  const [accessFor, setAccessFor] = useState<string | null>(null);
  const setModule = useServerFn(setMemberModuleAccess);
  const resetModules = useServerFn(resetMemberModuleAccess);
  const accessMember = data?.members.find((m) => m.id === accessFor) ?? null;

  const invalidate = () => queryClient.invalidateQueries();

  const accessMutation = useMutation({
    mutationFn: (v: { module: string; enabled: boolean | null }) =>
      setModule({ data: { userId: accessFor!, module: v.module as never, enabled: v.enabled } }),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });
  const resetMutation = useMutation({
    mutationFn: () => resetModules({ data: { userId: accessFor! } }),
    onSuccess: () => {
      toast.success("Agora segue só o papel");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const roleMutation = useMutation({
    mutationFn: (v: { userId: string; role: AssignableRole }) => setRole({ data: v }),
    onSuccess: () => {
      toast.success("Papel atualizado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      invite({ data: { email, fullName: fullName || undefined, role, password: password.trim() || undefined } }),
    onSuccess: (res) => {
      setCredentials(res);
      setEmail("");
      setFullName("");
      setPassword("");
      toast.success(res.existing ? "Conta existente adicionada ao workspace" : "Acesso criado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => remove({ data: { userId } }),
    onSuccess: () => {
      toast.success("Membro removido da organização");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card-soft space-y-3 p-5">
        <p className="text-sm font-semibold">Membros</p>
        <ul className="divide-y divide-border">
          {data?.members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{m.full_name ?? m.email}</p>
                <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {m.workspaceRole === "owner"
                    ? "Proprietário · acesso total"
                    : m.access.locked
                      ? "Acesso total"
                      : "Áreas: " +
                        (data.modules
                          .filter((x) => m.access.modules.includes(x.key))
                          .map((x) => x.label.split(" (")[0])
                          .join(", ") || "nenhuma")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Select
                  value={m.role ?? "sdr"}
                  disabled={!data.isAdmin || roleMutation.isPending || m.workspaceRole === "owner"}
                  onValueChange={(v) => roleMutation.mutate({ userId: m.id, role: v as AssignableRole })}
                >
                  <SelectTrigger className="h-8 w-[150px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {data.isAdmin && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAccessFor(m.id)}
                    title="Áreas que esta pessoa pode abrir"
                  >
                    <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Acessos
                  </Button>
                )}
                {data.isAdmin && m.id !== data.currentUserId && m.workspaceRole !== "owner" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Remover do workspace"
                    onClick={() => {
                      const who = m.full_name ?? m.email;
                      if (window.confirm("Remover " + who + " deste workspace? A conta continua existindo."))
                        removeMutation.mutate(m.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="card-soft space-y-3 p-5">
        <p className="text-sm font-semibold">Criar acesso interno</p>
        <p className="text-xs text-muted-foreground">
          Ferramenta de uso interno: defina a senha do colaborador ou deixe em branco para gerar uma senha provisória.
        </p>
        <div className="space-y-1.5">
          <Label>E-mail</Label>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sdr@agencia.com" />
        </div>
        <div className="space-y-1.5">
          <Label>Nome</Label>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nome do colaborador" />
        </div>
        <div className="space-y-1.5">
          <Label>Papel</Label>
          <Select value={role} onValueChange={(v) => setRoleValue(v as AssignableRole)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Senha (opcional)</Label>
          <Input
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres — em branco gera automática"
          />
          {password.trim().length > 0 && password.trim().length < 6 && (
            <p className="text-xs text-destructive">A senha precisa ter pelo menos 6 caracteres.</p>
          )}
        </div>
        <Button
          size="sm"
          disabled={
            !data?.isAdmin ||
            !email.includes("@") ||
            (password.trim().length > 0 && password.trim().length < 6) ||
            inviteMutation.isPending
          }
          onClick={() => inviteMutation.mutate()}
        >
          Criar acesso
        </Button>
        {!data?.isAdmin && <p className="text-xs text-muted-foreground">Apenas administradores podem criar acessos.</p>}
        {credentials && credentials.existing && (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <p className="font-medium">{credentials.email} já tinha conta</p>
            <p className="mt-1 text-xs text-muted-foreground">
              A pessoa foi adicionada a este workspace e entra com a senha que já usa.
            </p>
          </div>
        )}
        {credentials && credentials.password && (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <p className="font-medium">Senha provisória</p>
            <p className="mt-1 break-all text-xs text-muted-foreground">
              {credentials.email} — <span className="font-mono">{credentials.password}</span>
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={() => {
                navigator.clipboard.writeText(`${credentials.email} / ${credentials.password}`);
                toast.success("Copiado");
              }}
            >
              <Copy className="mr-2 h-3.5 w-3.5" /> Copiar
            </Button>
          </div>
        )}
      </div>

      <MemberAccessDialog
        open={accessFor !== null}
        onOpenChange={(open) => {
          if (!open) setAccessFor(null);
        }}
        name={accessMember?.full_name ?? accessMember?.email ?? ""}
        roleLabel={accessMember?.workspaceRole === "owner" ? "Proprietário" : roleLabel(accessMember?.role ?? null)}
        modules={data?.modules ?? []}
        access={accessMember?.access ?? null}
        busy={accessMutation.isPending || resetMutation.isPending}
        onToggle={(module, enabled) => accessMutation.mutate({ module, enabled })}
        onReset={() => resetMutation.mutate()}
      />
    </div>
  );
}

function StagesCard() {
  const queryClient = useQueryClient();
  const { data } = useQuery(workspaceQuery);
  const create = useServerFn(createStage);
  const update = useServerFn(updateStage);
  const reorder = useServerFn(reorderStages);
  const del = useServerFn(deleteStage);
  const [name, setName] = useState("");
  const [color, setColor] = useState("slate");

  const stages = data?.stages ?? [];
  const invalidate = () => queryClient.invalidateQueries();
  const onError = (e: Error) => toast.error(e.message);

  const createMutation = useMutation({
    mutationFn: () => create({ data: { name, color } }),
    onSuccess: () => {
      setName("");
      toast.success("Etapa criada");
      invalidate();
    },
    onError,
  });
  const updateMutation = useMutation({
    mutationFn: (v: { id: string; name?: string; color?: string }) => update({ data: v }),
    onSuccess: invalidate,
    onError,
  });
  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => reorder({ data: { ids } }),
    onSuccess: invalidate,
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => {
      toast.success("Etapa excluída");
      invalidate();
    },
    onError,
  });

  const move = (index: number, dir: -1 | 1) => {
    const ids = stages.map((s) => s.id);
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    reorderMutation.mutate(ids as string[]);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="card-soft space-y-2 p-5">
        <p className="text-sm font-semibold">Etapas do funil</p>
        <p className="text-xs text-muted-foreground">A ordem define as colunas do pipeline.</p>
        <ul className="divide-y divide-border">
          {stages.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 py-2.5">
              <Input
                defaultValue={s.name}
                className="h-8 w-44"
                onBlur={(e) => e.target.value !== s.name && updateMutation.mutate({ id: s.id, name: e.target.value })}
              />
              <Select value={s.color} onValueChange={(v) => updateMutation.mutate({ id: s.id, color: v })}>
                <SelectTrigger className="h-8 w-[130px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COLORS.map((c) => (
                    <SelectItem key={c} value={c}>
                      <span className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 rounded-full ${STAGE_DOT[c]}`} />
                        {c}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="ml-auto flex items-center gap-1">
                <Button size="icon" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => move(i, 1)} disabled={i === stages.length - 1}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(s.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="card-soft space-y-3 p-5">
        <p className="text-sm font-semibold">Nova etapa</p>
        <div className="space-y-1.5">
          <Label>Nome</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Reunião remarcada" />
        </div>
        <div className="space-y-1.5">
          <Label>Cor</Label>
          <Select value={color} onValueChange={setColor}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COLORS.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" disabled={name.trim().length < 2 || createMutation.isPending} onClick={() => createMutation.mutate()}>
          Adicionar etapa
        </Button>
        <div className="flex flex-wrap gap-2 pt-2">
          {stages.map((s) => (
            <StageBadge key={s.id} name={s.name} color={s.color} />
          ))}
        </div>
      </div>
    </div>
  );
}

function LossReasonsCard() {
  const queryClient = useQueryClient();
  const list = useServerFn(listLossReasons);
  const create = useServerFn(createLossReason);
  const del = useServerFn(deleteLossReason);
  const { data } = useQuery({ queryKey: ["loss-reasons"], queryFn: () => list() });
  const [name, setName] = useState("");
  const invalidate = () => queryClient.invalidateQueries();
  const onError = (e: Error) => toast.error(e.message);

  const createMutation = useMutation({
    mutationFn: () => create({ data: { name } }),
    onSuccess: () => {
      setName("");
      invalidate();
    },
    onError,
  });
  const deleteMutation = useMutation({ mutationFn: (id: string) => del({ data: { id } }), onSuccess: invalidate, onError });

  return (
    <div className="card-soft max-w-xl space-y-3 p-5">
      <p className="text-sm font-semibold">Motivos de perda</p>
      <p className="text-xs text-muted-foreground">Exibidos quando um lead é movido para a etapa Perdido.</p>
      <ul className="divide-y divide-border">
        {data?.map((r) => (
          <li key={r.id} className="flex items-center justify-between py-2 text-sm">
            <span>{r.name}</span>
            <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(r.id)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Novo motivo" />
        <Button size="sm" disabled={name.trim().length < 2 || createMutation.isPending} onClick={() => createMutation.mutate()}>
          Adicionar
        </Button>
      </div>
    </div>
  );
}

function DemoDataCard() {
  const queryClient = useQueryClient();
  const clear = useServerFn(clearDemoData);
  const clearMutation = useMutation({
    mutationFn: () => clear(),
    onSuccess: () => {
      toast.success("Dados de demonstração removidos");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="card-soft max-w-xl space-y-3 p-5">
      <p className="text-sm font-semibold">Dados de demonstração</p>
      <p className="text-sm text-muted-foreground">
        Remove todos os leads, tarefas, quizzes e atividades marcados como demo. Seus dados reais permanecem.
      </p>
      <Button size="sm" variant="outline" disabled={clearMutation.isPending} onClick={() => clearMutation.mutate()}>
        Limpar dados de demonstração
      </Button>
    </div>
  );
}
