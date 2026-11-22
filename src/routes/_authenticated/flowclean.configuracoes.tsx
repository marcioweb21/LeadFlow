import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  Shield,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import {
  fcAddTeamMember,
  fcChecklistTemplate,
  fcDeleteChecklistItem,
  fcDeleteChecklistStage,
  fcDeleteServiceType,
  fcListServiceTypes,
  fcListTeam,
  fcReorderChecklistItems,
  fcReorderChecklistStages,
  fcReorderServiceTypes,
  fcSaveChecklistItem,
  fcSaveChecklistStage,
  fcSaveServiceType,
  fcUpdateTeamMember,
} from "@/lib/flowclean.functions";
import { FC_ROLE_LABEL } from "@/lib/flowclean/shared";
import { FcShell } from "@/components/flowclean/shell";
import { EmptyBox, ErrorBlock, LoadingBlock } from "@/components/flowclean/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/flowclean/configuracoes")({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <FcShell
      title="Configurações"
      subtitle="Tipos de serviço, checklist padrão e acessos"
      allow={["admin"]}
    >
      <Tabs defaultValue="checklist" className="mx-auto max-w-4xl">
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="checklist">
            <ListChecks className="mr-1.5 h-4 w-4" /> Checklist padrão
          </TabsTrigger>
          <TabsTrigger value="types">
            <Tags className="mr-1.5 h-4 w-4" /> Tipos de serviço
          </TabsTrigger>
          <TabsTrigger value="team">
            <Shield className="mr-1.5 h-4 w-4" /> Equipe e acessos
          </TabsTrigger>
        </TabsList>
        <TabsContent value="checklist">
          <ChecklistTemplate />
        </TabsContent>
        <TabsContent value="types">
          <ServiceTypes />
        </TabsContent>
        <TabsContent value="team">
          <Team />
        </TabsContent>
      </Tabs>
    </FcShell>
  );
}

function move<T>(list: T[], index: number, delta: number): T[] {
  const next = [...list];
  const target = index + delta;
  if (target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["fc"] });
}

/** Edição inline de um texto curto. */
function InlineText({
  value,
  onSave,
  pending,
}: {
  value: string;
  onSave: (v: string) => void;
  pending: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  if (!editing) {
    return (
      <button
        className="group flex min-w-0 items-center gap-1.5 text-left"
        onClick={() => (setText(value), setEditing(true))}
      >
        <span className="truncate">{value}</span>
        <Pencil className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />
      </button>
    );
  }
  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim().length >= 2) {
          onSave(text.trim());
          setEditing(false);
        }
      }}
    >
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="h-8"
        autoFocus
        maxLength={200}
      />
      <Button
        type="submit"
        size="icon"
        variant="ghost"
        className="h-8 w-8"
        disabled={pending || text.trim().length < 2}
        aria-label="Salvar"
      >
        <Check className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="h-8 w-8"
        onClick={() => setEditing(false)}
        aria-label="Cancelar"
      >
        <X className="h-4 w-4" />
      </Button>
    </form>
  );
}

/* ---------------- Checklist padrão ---------------- */

function ChecklistTemplate() {
  const invalidate = useInvalidate();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["fc", "checklist-template"],
    queryFn: () => fcChecklistTemplate(),
  });
  const saveStage = useServerFn(fcSaveChecklistStage);
  const deleteStage = useServerFn(fcDeleteChecklistStage);
  const reorderStages = useServerFn(fcReorderChecklistStages);
  const saveItem = useServerFn(fcSaveChecklistItem);
  const deleteItem = useServerFn(fcDeleteChecklistItem);
  const reorderItems = useServerFn(fcReorderChecklistItems);
  const [newStage, setNewStage] = useState("");
  const [newItem, setNewItem] = useState<Record<string, string>>({});

  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => void invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <LoadingBlock />;
  if (error || !data) return <ErrorBlock error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-accent/60 px-3 py-2 text-xs text-accent-foreground">
        Cada serviço novo recebe uma <strong>cópia</strong> deste modelo. Alterações aqui valem só
        para os próximos serviços — checklists já criados não mudam.
      </p>

      {data.length === 0 && (
        <EmptyBox
          icon={ListChecks}
          title="Nenhuma etapa no checklist"
          text="Crie a primeira etapa abaixo."
        />
      )}

      {data.map((stage, sIdx) => (
        <section key={stage.id} className="card-soft p-4">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {sIdx + 1}
            </span>
            <div className="min-w-0 flex-1 font-semibold">
              <InlineText
                value={stage.name}
                pending={run.isPending}
                onSave={(name) => run.mutate(() => saveStage({ data: { id: stage.id, name } }))}
              />
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              disabled={sIdx === 0 || run.isPending}
              aria-label="Mover etapa para cima"
              onClick={() =>
                run.mutate(() =>
                  reorderStages({ data: { ids: move(data, sIdx, -1).map((s) => s.id) } }),
                )
              }
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              disabled={sIdx === data.length - 1 || run.isPending}
              aria-label="Mover etapa para baixo"
              onClick={() =>
                run.mutate(() =>
                  reorderStages({ data: { ids: move(data, sIdx, 1).map((s) => s.id) } }),
                )
              }
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive hover:text-destructive"
              aria-label="Excluir etapa"
              disabled={run.isPending}
              onClick={() => {
                if (
                  window.confirm(
                    `Excluir a etapa "${stage.name}" e suas ${stage.items.length} tarefa(s) do modelo?`,
                  )
                ) {
                  run.mutate(() => deleteStage({ data: { id: stage.id } }));
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          <ul className="mt-3 space-y-1">
            {stage.items.map((item, iIdx) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50"
              >
                <div className="min-w-0 flex-1 text-sm">
                  <InlineText
                    value={item.label}
                    pending={run.isPending}
                    onSave={(label) =>
                      run.mutate(() =>
                        saveItem({
                          data: { id: item.id, stageId: stage.id, label, required: item.required },
                        }),
                      )
                    }
                  />
                </div>
                <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                  <Switch
                    checked={item.required}
                    disabled={run.isPending}
                    onCheckedChange={(required) =>
                      run.mutate(() =>
                        saveItem({
                          data: { id: item.id, stageId: stage.id, label: item.label, required },
                        }),
                      )
                    }
                  />
                  <span className="hidden sm:inline">
                    {item.required ? "Obrigatória" : "Opcional"}
                  </span>
                </label>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  disabled={iIdx === 0 || run.isPending}
                  aria-label="Mover tarefa para cima"
                  onClick={() =>
                    run.mutate(() =>
                      reorderItems({
                        data: {
                          stageId: stage.id,
                          ids: move(stage.items, iIdx, -1).map((i) => i.id),
                        },
                      }),
                    )
                  }
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  disabled={iIdx === stage.items.length - 1 || run.isPending}
                  aria-label="Mover tarefa para baixo"
                  onClick={() =>
                    run.mutate(() =>
                      reorderItems({
                        data: {
                          stageId: stage.id,
                          ids: move(stage.items, iIdx, 1).map((i) => i.id),
                        },
                      }),
                    )
                  }
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  disabled={run.isPending}
                  aria-label="Excluir tarefa"
                  onClick={() => run.mutate(() => deleteItem({ data: { id: item.id } }))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>

          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const label = (newItem[stage.id] ?? "").trim();
              if (label.length < 2) return;
              run.mutate(() => saveItem({ data: { stageId: stage.id, label, required: true } }));
              setNewItem((m) => ({ ...m, [stage.id]: "" }));
            }}
          >
            <Input
              value={newItem[stage.id] ?? ""}
              onChange={(e) => setNewItem((m) => ({ ...m, [stage.id]: e.target.value }))}
              placeholder="Nova tarefa"
              className="h-9"
              maxLength={200}
            />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={(newItem[stage.id] ?? "").trim().length < 2 || run.isPending}
            >
              <Plus className="mr-1 h-4 w-4" /> Tarefa
            </Button>
          </form>
        </section>
      ))}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (newStage.trim().length < 2) return;
          run.mutate(() => saveStage({ data: { name: newStage.trim() } }));
          setNewStage("");
        }}
      >
        <Input
          value={newStage}
          onChange={(e) => setNewStage(e.target.value)}
          placeholder="Nome da nova etapa"
          maxLength={80}
        />
        <Button type="submit" disabled={newStage.trim().length < 2 || run.isPending}>
          {run.isPending ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Plus className="mr-1.5 h-4 w-4" />
          )}{" "}
          Etapa
        </Button>
      </form>
    </div>
  );
}

/* ---------------- Tipos de serviço ---------------- */

function ServiceTypes() {
  const invalidate = useInvalidate();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["fc", "service-types", "all"],
    queryFn: () => fcListServiceTypes({ data: { includeInactive: true } }),
  });
  const save = useServerFn(fcSaveServiceType);
  const remove = useServerFn(fcDeleteServiceType);
  const reorder = useServerFn(fcReorderServiceTypes);
  const [name, setName] = useState("");

  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => void invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <LoadingBlock />;
  if (error || !data) return <ErrorBlock error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-4">
      <div className="card-soft divide-y divide-border p-0">
        {data.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">Nenhum tipo cadastrado.</p>
        )}
        {data.map((t, idx) => (
          <div
            key={t.id}
            className={cn("flex items-center gap-2 px-4 py-2.5", !t.active && "opacity-60")}
          >
            <div className="min-w-0 flex-1 text-sm font-medium">
              <InlineText
                value={t.name}
                pending={run.isPending}
                onSave={(n) =>
                  run.mutate(() => save({ data: { id: t.id, name: n, active: t.active } }))
                }
              />
            </div>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Switch
                checked={t.active}
                onCheckedChange={(active) =>
                  run.mutate(() => save({ data: { id: t.id, name: t.name, active } }))
                }
              />
              <span className="hidden sm:inline">{t.active ? "Ativo" : "Inativo"}</span>
            </label>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              disabled={idx === 0 || run.isPending}
              aria-label="Mover para cima"
              onClick={() =>
                run.mutate(() => reorder({ data: { ids: move(data, idx, -1).map((x) => x.id) } }))
              }
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              disabled={idx === data.length - 1 || run.isPending}
              aria-label="Mover para baixo"
              onClick={() =>
                run.mutate(() => reorder({ data: { ids: move(data, idx, 1).map((x) => x.id) } }))
              }
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive hover:text-destructive"
              aria-label="Excluir tipo"
              onClick={() => {
                if (
                  window.confirm(
                    `Excluir o tipo "${t.name}"? Serviços já cadastrados mantêm o nome.`,
                  )
                )
                  run.mutate(() => remove({ data: { id: t.id } }));
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length < 2) return;
          run.mutate(() => save({ data: { name: name.trim(), active: true } }));
          setName("");
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Novo tipo de serviço"
          maxLength={80}
        />
        <Button type="submit" disabled={name.trim().length < 2 || run.isPending}>
          <Plus className="mr-1.5 h-4 w-4" /> Adicionar
        </Button>
      </form>
    </div>
  );
}

/* ---------------- Equipe ---------------- */

function Team() {
  const invalidate = useInvalidate();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["fc", "team"],
    queryFn: () => fcListTeam(),
  });
  const update = useServerFn(fcUpdateTeamMember);
  const [adding, setAdding] = useState(false);

  const run = useMutation({
    mutationFn: (v: { id: string; role: "admin" | "manager"; status: "active" | "inactive" }) =>
      update({ data: v }),
    onSuccess: () => {
      toast.success("Acesso atualizado");
      void invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <LoadingBlock />;
  if (error || !data) return <ErrorBlock error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-4">
      <div className="grid gap-2 text-xs sm:grid-cols-3">
        {[
          { t: "Administrador", d: "Controle total da empresa no FlowClean." },
          { t: "Gestor", d: "Clientes, agenda, profissionais e serviços." },
          {
            t: "Higienizador",
            d: "Somente os próprios atendimentos (cadastrado em Higienizadores).",
          },
        ].map((r) => (
          <div key={r.t} className="rounded-lg border border-border p-3">
            <p className="font-semibold">{r.t}</p>
            <p className="mt-0.5 text-muted-foreground">{r.d}</p>
          </div>
        ))}
      </div>
      <div className="card-soft divide-y divide-border p-0">
        {data.map((m) => (
          <div key={m.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {m.name ?? m.email}{" "}
                {m.isMe && <span className="text-xs text-muted-foreground">(você)</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">{m.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={m.role}
                disabled={m.isMe || run.isPending}
                onValueChange={(role) =>
                  run.mutate({
                    id: m.id,
                    role: role as "admin" | "manager",
                    status: m.status as "active" | "inactive",
                  })
                }
              >
                <SelectTrigger className="h-8 w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">{FC_ROLE_LABEL.admin}</SelectItem>
                  <SelectItem value="manager">{FC_ROLE_LABEL.manager}</SelectItem>
                </SelectContent>
              </Select>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Switch
                  checked={m.status === "active"}
                  disabled={m.isMe || run.isPending}
                  onCheckedChange={(on) =>
                    run.mutate({
                      id: m.id,
                      role: m.role as "admin" | "manager",
                      status: on ? "active" : "inactive",
                    })
                  }
                />
                {m.status === "active" ? "Ativo" : "Inativo"}
              </label>
            </div>
          </div>
        ))}
      </div>
      <Button onClick={() => setAdding(true)}>
        <Plus className="mr-1.5 h-4 w-4" /> Adicionar administrador ou gestor
      </Button>
      {adding && <AddMemberDialog onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddMemberDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const add = useServerFn(fcAddTeamMember);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    role: "manager" as "admin" | "manager",
    password: "",
  });
  const mutation = useMutation({
    mutationFn: () =>
      add({
        data: {
          fullName: form.fullName,
          email: form.email,
          role: form.role,
          ...(form.password ? { password: form.password } : {}),
        },
      }),
    onSuccess: async () => {
      toast.success("Acesso liberado");
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const valid =
    form.fullName.trim().length >= 2 &&
    /^\S+@\S+\.\S+$/.test(form.email) &&
    (!form.password || form.password.length >= 8);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar à equipe do FlowClean</DialogTitle>
          <DialogDescription>
            Se o e-mail ainda não tiver conta, defina uma senha inicial.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="t-name">Nome</Label>
            <Input
              id="t-name"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t-email">E-mail</Label>
            <Input
              id="t-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Papel</Label>
            <Select
              value={form.role}
              onValueChange={(v) => setForm((f) => ({ ...f, role: v as "admin" | "manager" }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manager">Gestor</SelectItem>
                <SelectItem value="admin">Administrador</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t-pass">Senha inicial (somente para conta nova)</Label>
            <Input
              id="t-pass"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Adicionar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
