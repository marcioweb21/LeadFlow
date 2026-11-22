import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Ban, KeyRound, Plus, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { MemberAccessDialog } from "@/components/settings/member-access-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { AssignableRole } from "@/lib/access-control";
import {
  addUserToWorkspace,
  createPlatformUser,
  deletePlatformUser,
  listPlatformUsers,
  removeUserFromWorkspace,
  resetUserModules,
  setPlatformAdmin,
  setUserBlocked,
  setUserModule,
  setUserPassword,
  setUserWorkspaceRole,
} from "@/lib/platform-users.functions";

export const Route = createFileRoute("/_authenticated/admin/usuarios")({
  head: () => ({ meta: [{ title: "Usuários e acessos — Administração Lead Flow" }] }),
  component: AdminUsers,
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

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Nunca entrou";

type Data = Awaited<ReturnType<typeof listPlatformUsers>>;
type UserRow = Data["users"][number];

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir.");

function AdminUsers() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["platform-users"], queryFn: () => listPlatformUsers() });
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["platform-users"] });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = data?.users ?? [];
    if (!term) return list;
    return list.filter((u) =>
      [u.name, u.email, ...u.workspaces.map((w) => w.orgName)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term)),
    );
  }, [data, search]);

  const selected = data?.users.find((u) => u.id === selectedId) ?? null;

  return (
    <AdminShell
      title="Usuários e acessos"
      subtitle="Todas as contas da plataforma: quem é, onde trabalha, o que pode abrir e quando entrou."
      actions={
        <Button onClick={() => setCreating(true)} disabled={!data}>
          <UserPlus className="mr-2 h-4 w-4" /> Novo usuário
        </Button>
      }
    >
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por nome, e-mail ou organização"
        className="mb-4 max-w-md border-white/10 bg-white/5 text-slate-100 placeholder:text-slate-500"
      />

      {isLoading ? (
        <p className="text-sm text-slate-400">Carregando…</p>
      ) : error ? (
        <p className="text-sm text-red-400">{errorText(error)}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-400">Nenhuma conta encontrada.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Pessoa</th>
                <th className="px-4 py-3">Organizações e papéis</th>
                <th className="px-4 py-3">Último acesso</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className="border-t border-white/5 align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">{u.name ?? "—"}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {u.workspaces.length === 0 ? (
                      <span className="text-xs text-slate-500">Nenhuma</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {u.workspaces.map((w) => (
                          <span key={w.orgId} className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-slate-300">
                            {w.orgName} ·{" "}
                            {w.workspaceRole === "owner" ? "Proprietário" : roleLabel(w.role)}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">{fmtDate(u.lastSignInAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {u.platformAdmin && <Badge className="bg-sky-500/20 text-sky-200">Admin geral</Badge>}
                      {u.blocked && <Badge variant="destructive">Bloqueado</Badge>}
                      {!u.confirmed && <Badge variant="secondary">E-mail não confirmado</Badge>}
                      {!u.platformAdmin && !u.blocked && u.confirmed && (
                        <span className="text-xs text-slate-400">Ativo</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="secondary" onClick={() => setSelectedId(u.id)}>
                      Gerenciar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && (
        <CreateUserDialog
          open={creating}
          onOpenChange={setCreating}
          organizations={data.organizations}
          onDone={refresh}
        />
      )}
      {data && selected && (
        <ManageUserDialog
          user={selected}
          organizations={data.organizations}
          modules={data.modules}
          onClose={() => setSelectedId(null)}
          onChanged={refresh}
        />
      )}
    </AdminShell>
  );
}

/* --------------------------------- Novo usuário --------------------------------- */

function CreateUserDialog({
  open,
  onOpenChange,
  organizations,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizations: { id: string; name: string }[];
  onDone: () => void;
}) {
  const [form, setForm] = useState({
    email: "",
    fullName: "",
    password: "",
    orgId: "",
    role: "sdr" as AssignableRole,
    platformAdmin: false,
  });
  const [result, setResult] = useState<{ email: string; password: string | null; existing: boolean } | null>(null);

  const create = useMutation({
    mutationFn: () =>
      createPlatformUser({
        data: {
          email: form.email,
          fullName: form.fullName,
          password: form.password.trim() || undefined,
          orgId: form.orgId,
          role: form.role,
          platformAdmin: form.platformAdmin,
        },
      }),
    onSuccess: (res) => {
      setResult(res);
      onDone();
      toast.success(res.existing ? "Conta existente vinculada" : "Usuário criado");
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const close = (next: boolean) => {
    if (!next) {
      setResult(null);
      setForm({ email: "", fullName: "", password: "", orgId: "", role: "sdr", platformAdmin: false });
    }
    onOpenChange(next);
  };

  const pwdShort = form.password.trim().length > 0 && form.password.trim().length < 8;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo usuário</DialogTitle>
          <DialogDescription>
            Cria o login já dentro de uma organização. Se o e-mail já tiver conta, ela só é adicionada à organização.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3 text-sm">
            {result.existing ? (
              <p>
                <strong>{result.email}</strong> já tinha conta e foi adicionada. Ela entra com a senha que já usa.
              </p>
            ) : (
              <>
                <p>Login criado. Envie estes dados para a pessoa:</p>
                <div className="rounded-md border bg-muted/40 p-3 font-mono text-xs">
                  {result.email}
                  <br />
                  {result.password}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(`${result.email} / ${result.password}`);
                    toast.success("Copiado");
                  }}
                >
                  Copiar
                </Button>
              </>
            )}
            <DialogFooter>
              <Button onClick={() => close(false)}>Concluir</Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nome</Label>
                <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label>E-mail</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Senha inicial</Label>
              <Input
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Em branco gera uma senha provisória"
              />
              {pwdShort && <p className="text-xs text-destructive">Use pelo menos 8 caracteres.</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Organização</Label>
                <Select value={form.orgId} onValueChange={(v) => setForm({ ...form, orgId: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolha" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {o.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Papel</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as AssignableRole })}>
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
            </div>
            <label className="flex items-start gap-2 rounded-md border p-3 text-sm">
              <Checkbox
                checked={form.platformAdmin}
                onCheckedChange={(v) => setForm({ ...form, platformAdmin: v === true })}
                className="mt-0.5"
              />
              <span>
                <span className="font-medium">Administrador geral da plataforma</span>
                <span className="block text-xs text-muted-foreground">
                  Acessa este painel, vê todas as contas e cria organizações.
                </span>
              </span>
            </label>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => close(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!form.orgId || pwdShort || create.isPending}>
                {create.isPending ? "Criando…" : "Criar usuário"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------- Gerenciar --------------------------------- */

function ManageUserDialog({
  user,
  organizations,
  modules,
  onClose,
  onChanged,
}: {
  user: UserRow;
  organizations: { id: string; name: string }[];
  modules: { key: string; label: string }[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [accessOrg, setAccessOrg] = useState<string | null>(null);
  const [addOrg, setAddOrg] = useState("");
  const [addRole, setAddRole] = useState<AssignableRole>("sdr");
  const [newPassword, setNewPassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");

  const run = <T,>(fn: () => Promise<T>, success: string) => ({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(success);
      onChanged();
    },
    onError: (e: unknown) => toast.error(errorText(e)),
  });

  const roleMutation = useMutation({
    mutationFn: (v: { orgId: string; role: AssignableRole }) =>
      setUserWorkspaceRole({ data: { userId: user.id, ...v } }),
    onSuccess: () => {
      toast.success("Papel atualizado");
      onChanged();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const removeMutation = useMutation({
    mutationFn: (orgId: string) => removeUserFromWorkspace({ data: { userId: user.id, orgId } }),
    onSuccess: () => {
      toast.success("Removido da organização");
      onChanged();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const addMutation = useMutation(
    run(() => addUserToWorkspace({ data: { userId: user.id, orgId: addOrg, role: addRole } }), "Adicionado à organização"),
  );
  const moduleMutation = useMutation({
    mutationFn: (v: { module: string; enabled: boolean | null }) =>
      setUserModule({ data: { userId: user.id, orgId: accessOrg!, module: v.module as never, enabled: v.enabled } }),
    onSuccess: () => onChanged(),
    onError: (e) => toast.error(errorText(e)),
  });
  const resetMutation = useMutation(
    run(() => resetUserModules({ data: { userId: user.id, orgId: accessOrg! } }), "Agora segue só o papel"),
  );
  const blockMutation = useMutation(
    run(
      () => setUserBlocked({ data: { userId: user.id, blocked: !user.blocked } }),
      user.blocked ? "Login liberado" : "Login bloqueado",
    ),
  );
  const adminMutation = useMutation(
    run(
      () => setPlatformAdmin({ data: { userId: user.id, enabled: !user.platformAdmin } }),
      user.platformAdmin ? "Deixou de ser admin geral" : "Agora é admin geral",
    ),
  );
  const passwordMutation = useMutation({
    mutationFn: () => setUserPassword({ data: { userId: user.id, password: newPassword } }),
    onSuccess: () => {
      toast.success("Senha alterada");
      setNewPassword("");
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deletePlatformUser({ data: { userId: user.id, confirmEmail: confirmDelete } }),
    onSuccess: () => {
      toast.success("Conta excluída");
      onChanged();
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const accessWorkspace = user.workspaces.find((w) => w.orgId === accessOrg) ?? null;
  const available = organizations.filter((o) => !user.workspaces.some((w) => w.orgId === o.id));

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{user.name ?? user.email}</DialogTitle>
            <DialogDescription>
              {user.email} · criado em {new Date(user.createdAt).toLocaleDateString("pt-BR")} · último acesso:{" "}
              {fmtDate(user.lastSignInAt)}
            </DialogDescription>
          </DialogHeader>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Organizações</h3>
            {user.workspaces.length === 0 && (
              <p className="text-sm text-muted-foreground">Esta conta não está em nenhuma organização.</p>
            )}
            {user.workspaces.map((w) => (
              <div key={w.orgId} className="flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{w.orgName}</p>
                  <p className="text-xs text-muted-foreground">
                    {w.access.locked
                      ? "Acesso total"
                      : "Áreas: " +
                        (modules
                          .filter((m) => w.access.modules.includes(m.key))
                          .map((m) => m.label.split(" (")[0])
                          .join(", ") || "nenhuma")}
                  </p>
                </div>
                {w.workspaceRole === "owner" ? (
                  <Badge variant="secondary">Proprietário</Badge>
                ) : (
                  <Select
                    value={w.role ?? "sdr"}
                    disabled={roleMutation.isPending}
                    onValueChange={(v) => roleMutation.mutate({ orgId: w.orgId, role: v as AssignableRole })}
                  >
                    <SelectTrigger className="h-8 w-[140px]">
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
                )}
                <Button size="sm" variant="outline" onClick={() => setAccessOrg(w.orgId)}>
                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Acessos
                </Button>
                {w.workspaceRole !== "owner" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Remover desta organização"
                    onClick={() => {
                      if (window.confirm("Remover " + user.email + " de " + w.orgName + "?")) removeMutation.mutate(w.orgId);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}

            {available.length > 0 && (
              <div className="flex flex-wrap items-end gap-2 rounded-md border border-dashed p-3">
                <div className="min-w-[180px] flex-1 space-y-1.5">
                  <Label className="text-xs">Adicionar a outra organização</Label>
                  <Select value={addOrg} onValueChange={setAddOrg}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Escolha" />
                    </SelectTrigger>
                    <SelectContent>
                      {available.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Select value={addRole} onValueChange={(v) => setAddRole(v as AssignableRole)}>
                  <SelectTrigger className="h-9 w-[140px]">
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
                <Button size="sm" disabled={!addOrg || addMutation.isPending} onClick={() => addMutation.mutate()}>
                  <Plus className="mr-1 h-4 w-4" /> Adicionar
                </Button>
              </div>
            )}
          </section>

          <section className="space-y-3 border-t pt-4">
            <h3 className="text-sm font-semibold">Conta</h3>
            <label className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
              <span>
                <span className="font-medium">Administrador geral</span>
                <span className="block text-xs text-muted-foreground">Acessa este painel e todas as contas.</span>
              </span>
              <Switch
                checked={user.platformAdmin}
                disabled={adminMutation.isPending}
                onCheckedChange={() => adminMutation.mutate()}
              />
            </label>

            <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
              <div className="min-w-[200px] flex-1 space-y-1.5">
                <Label className="text-xs">Definir nova senha</Label>
                <Input
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={newPassword.length < 8 || passwordMutation.isPending}
                onClick={() => passwordMutation.mutate()}
              >
                <KeyRound className="mr-1.5 h-3.5 w-3.5" /> Salvar senha
              </Button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
              <span>
                <span className="font-medium">{user.blocked ? "Login bloqueado" : "Bloquear login"}</span>
                <span className="block text-xs text-muted-foreground">
                  A pessoa não consegue entrar, mas a conta e os dados continuam.
                </span>
              </span>
              <Button
                size="sm"
                variant={user.blocked ? "default" : "outline"}
                disabled={blockMutation.isPending}
                onClick={() => blockMutation.mutate()}
              >
                <Ban className="mr-1.5 h-3.5 w-3.5" /> {user.blocked ? "Desbloquear" : "Bloquear"}
              </Button>
            </div>

            <div className="space-y-2 rounded-md border border-destructive/40 p-3 text-sm">
              <p className="font-medium text-destructive">Excluir conta</p>
              <p className="text-xs text-muted-foreground">
                Apaga o login e os vínculos desta pessoa. Não pode ser desfeito. As organizações e os dados delas
                continuam. Digite <strong>{user.email}</strong> para confirmar.
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  className="min-w-[200px] flex-1"
                  value={confirmDelete}
                  onChange={(e) => setConfirmDelete(e.target.value)}
                  placeholder={user.email}
                />
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={confirmDelete.trim().toLowerCase() !== user.email.toLowerCase() || deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate()}
                >
                  Excluir definitivamente
                </Button>
              </div>
            </div>
          </section>
        </DialogContent>
      </Dialog>

      <MemberAccessDialog
        open={accessOrg !== null}
        onOpenChange={(open) => {
          if (!open) setAccessOrg(null);
        }}
        name={(user.name ?? user.email) + (accessWorkspace ? " em " + accessWorkspace.orgName : "")}
        roleLabel={accessWorkspace?.workspaceRole === "owner" ? "Proprietário" : roleLabel(accessWorkspace?.role ?? null)}
        modules={modules}
        access={accessWorkspace?.access ?? null}
        busy={moduleMutation.isPending || resetMutation.isPending}
        onToggle={(module, enabled) => moduleMutation.mutate({ module, enabled })}
        onReset={() => resetMutation.mutate()}
      />
    </>
  );
}
