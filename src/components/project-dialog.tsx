import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { PROJECT_STATUS } from "@/components/ops-bits";
import { saveProject, listProjects } from "@/lib/operations.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Modal curto para criar/editar projeto. */
export function ProjectDialog({
  open,
  onOpenChange,
  defaults,
  project,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaults?: { clientId?: string | undefined } | undefined;
  project?: any;
  onSaved?: ((id: string) => void) | undefined;
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveProject);
  const fetchMeta = useServerFn(listProjects);
  const meta = useQuery({ queryKey: ["projects-meta"], queryFn: () => fetchMeta({ data: { limit: 1 } }), enabled: open });

  const [form, setForm] = useState({
    name: "",
    clientId: defaults?.clientId ?? "",
    description: "",
    status: "planning",
    ownerId: "",
    startsOn: "",
    dueOn: "",
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      name: project?.name ?? "",
      clientId: project?.client_id ?? defaults?.clientId ?? "",
      description: project?.description ?? "",
      status: project?.status ?? "planning",
      ownerId: project?.owner_id ?? "",
      startsOn: project?.starts_on ?? "",
      dueOn: project?.due_on ?? "",
    });
  }, [open, project, defaults?.clientId]);

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          id: project?.id,
          name: form.name,
          clientId: form.clientId || null,
          description: form.description || null,
          status: form.status as never,
          ownerId: form.ownerId || null,
          startsOn: form.startsOn || null,
          dueOn: form.dueOn || null,
        },
      }),
    onSuccess: (res: any) => {
      toast.success(project ? "Projeto atualizado" : "Projeto criado");
      onOpenChange(false);
      queryClient.invalidateQueries();
      onSaved?.(res.id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{project ? "Editar projeto" : "Novo projeto"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>Nome do projeto</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label>Cliente</Label>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.clientId}
              onChange={(e) => setForm({ ...form, clientId: e.target.value })}
            >
              <option value="">Sem cliente</option>
              {(meta.data?.clients ?? []).map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.company || c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Status</Label>
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {Object.entries(PROJECT_STATUS).map(([key, s]) => (
                  <option key={key} value={key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label>Responsável</Label>
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={form.ownerId}
                onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
              >
                <option value="">Sem responsável</option>
                {(meta.data?.members ?? []).map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name ?? m.email}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Início</Label>
              <Input type="date" value={form.startsOn ?? ""} onChange={(e) => setForm({ ...form, startsOn: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Prazo</Label>
              <Input type="date" value={form.dueOn ?? ""} onChange={(e) => setForm({ ...form, dueOn: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Descrição</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={form.name.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate()}>
            {project ? "Salvar" : "Criar projeto"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
