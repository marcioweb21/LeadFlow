import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listPlatformClients } from "@/lib/platform.functions";
import { deleteWorkspace } from "@/lib/workspace.functions";
import { AdminShell, formatCurrency } from "@/components/admin/admin-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin/workspaces")({
  head: () => ({
    meta: [
      { title: "Workspaces — Administração Lead Flow" },
      { name: "description", content: "Todos os workspaces da plataforma Lead Flow, com dono, status, usuários e leads." },
      { property: "og:title", content: "Workspaces — Administração Lead Flow" },
      { property: "og:description", content: "Dono, status, plano, usuários e leads de cada workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminWorkspaces,
});

function AdminWorkspaces() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const [confirmation, setConfirmation] = useState("");

  const { data, isLoading } = useQuery({ queryKey: ["platform-clients"], queryFn: () => listPlatformClients() });

  const remove = useMutation({
    mutationFn: () => deleteWorkspace({ data: { workspaceId: target!.id, confirmation } }),
    onSuccess: async () => {
      setTarget(null);
      setConfirmation("");
      await queryClient.invalidateQueries({ queryKey: ["platform-clients"] });
      toast.success("Workspace excluído");
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível excluir o workspace"),
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return data ?? [];
    return (data ?? []).filter((w) =>
      [w.name, w.slug, w.ownerName, w.ownerEmail, w.plan, w.status]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [data, search]);

  return (
    <AdminShell title="Workspaces" subtitle="Estruturas independentes, sem qualquer compartilhamento de dados">
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por nome, empresa, dono, e-mail, status ou plano"
        className="mb-4 max-w-md border-white/10 bg-white/5 text-slate-100 placeholder:text-slate-500"
      />

      {isLoading ? (
        <p className="text-sm text-slate-400">Carregando…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-400">Nenhum dado disponível.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Dono</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Plano</th>
                <th className="px-4 py-3">Criado em</th>
                <th className="px-4 py-3">Usuários</th>
                <th className="px-4 py-3">Leads</th>
                <th className="px-4 py-3">MRR</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w.id} className="border-t border-white/5">
                  <td className="px-4 py-3 font-medium">{w.name}</td>
                  <td className="px-4 py-3 text-slate-300">{w.ownerEmail ?? "—"}</td>
                  <td className="px-4 py-3">{w.status}</td>
                  <td className="px-4 py-3 text-slate-300">{w.plan ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">{new Date(w.createdAt).toLocaleDateString("pt-BR")}</td>
                  <td className="px-4 py-3">{w.users}</td>
                  <td className="px-4 py-3">{w.leads}</td>
                  <td className="px-4 py-3">{formatCurrency(w.mrr) ?? "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setTarget({ id: w.id, name: w.name })}
                      className="text-xs text-red-400 hover:underline"
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir workspace</DialogTitle>
            <DialogDescription>
              Esta ação excluirá permanentemente o workspace e todos os dados associados a ele. Digite
              {" "}
              <strong>{target?.name}</strong> para confirmar.
            </DialogDescription>
          </DialogHeader>
          <Input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder={target?.name} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={confirmation !== target?.name || remove.isPending}
              onClick={() => remove.mutate()}
            >
              {remove.isPending ? "Excluindo…" : "Excluir definitivamente"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
