import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AppShell, workspaceQuery } from "@/components/app-shell";
import { StageBadge } from "@/components/ui-bits";
import { updateOrganization, clearDemoData } from "@/lib/org.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — Operação Comercial" },
      { name: "description", content: "Gerencie os dados da organização, o time, as etapas do funil e os dados de demonstração." },
      { property: "og:title", content: "Configurações" },
      { property: "og:description", content: "Organização, time e etapas do funil." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const queryClient = useQueryClient();
  const { data } = useQuery(workspaceQuery);
  const update = useServerFn(updateOrganization);
  const clear = useServerFn(clearDemoData);
  const [name, setName] = useState("");

  const saveMutation = useMutation({
    mutationFn: () => update({ data: { name } }),
    onSuccess: () => {
      toast.success("Organização atualizada");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clearMutation = useMutation({
    mutationFn: () => clear(),
    onSuccess: () => {
      toast.success("Dados de demonstração removidos");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Configurações" subtitle="Organização, time e estrutura do funil.">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-soft space-y-3 p-5">
          <p className="text-sm font-semibold">Organização</p>
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={name || data?.organization?.name || ""} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button size="sm" disabled={name.trim().length < 2 || saveMutation.isPending} onClick={() => saveMutation.mutate()}>
            Salvar
          </Button>
          <p className="text-xs text-muted-foreground">Seu papel: {data?.role ?? "—"}</p>
        </div>

        <div className="card-soft space-y-3 p-5">
          <p className="text-sm font-semibold">Time</p>
          <ul className="space-y-2 text-sm">
            {data?.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between">
                <span>{m.full_name ?? m.email}</span>
                <span className="text-xs text-muted-foreground">{m.email}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Convites por e-mail chegam na próxima fase.</p>
        </div>

        <div className="card-soft space-y-3 p-5">
          <p className="text-sm font-semibold">Etapas do funil</p>
          <div className="flex flex-wrap gap-2">
            {data?.stages.map((s) => <StageBadge key={s.id} name={s.name} color={s.color} />)}
          </div>
        </div>

        <div className="card-soft space-y-3 p-5">
          <p className="text-sm font-semibold">Dados de demonstração</p>
          <p className="text-sm text-muted-foreground">
            Remove todos os leads, tarefas, quizzes e atividades marcados como demo. Seus dados reais permanecem.
          </p>
          <Button size="sm" variant="outline" disabled={clearMutation.isPending} onClick={() => clearMutation.mutate()}>
            Limpar dados de demonstração
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
