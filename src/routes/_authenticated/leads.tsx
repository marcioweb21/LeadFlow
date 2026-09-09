import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Search } from "lucide-react";
import { z } from "zod";
import { AppShell, workspaceQuery } from "@/components/app-shell";
import { EmptyState, PriorityBadge, StageBadge, relativeTime } from "@/components/ui-bits";
import { listLeads, createLead } from "@/lib/crm.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DealValueField, DeleteLeadButton } from "@/components/lead-actions";
import { LeadDrawer } from "@/components/lead-drawer";

const searchSchema = z.object({ lead: z.string().optional(), new: z.boolean().optional() });

export const Route = createFileRoute("/_authenticated/leads")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Leads — Operação Comercial" },
      { name: "description", content: "Base completa de leads com score, classificação, origem, próxima ação e timeline de atividades." },
      { property: "og:title", content: "Leads" },
      { property: "og:description", content: "Base de leads com score, origem e próxima ação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LeadsPage,
});

function LeadsPage() {
  const { lead: leadParam, new: openNew } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(Boolean(openNew));
  const [form, setForm] = useState({ name: "", company: "", whatsapp: "", email: "" });

  const fetchLeads = useServerFn(listLeads);
  const create = useServerFn(createLead);

  const workspace = useQuery(workspaceQuery);
  const leads = useQuery({
    queryKey: ["leads", search],
    queryFn: () => fetchLeads({ data: { search: search || undefined } }),
  });

  const createMutation = useMutation({
    mutationFn: () => create({ data: { ...form, company: form.company || undefined, whatsapp: form.whatsapp || undefined, email: form.email || undefined } }),
    onSuccess: () => {
      toast.success("Lead criado com a primeira ação agendada");
      setCreating(false);
      setForm({ name: "", company: "", whatsapp: "", email: "" });
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stageOf = (id: string | null) => workspace.data?.stages.find((s) => s.id === id);

  return (
    <AppShell
      title="Leads"
      subtitle="Toda a base comercial com score, origem e próxima ação."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Novo lead
        </Button>
      }
    >
      <div className="mb-4 flex items-center gap-2">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nome, empresa, e-mail ou WhatsApp" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="text-xs text-muted-foreground">{leads.data?.length ?? 0} leads</span>
      </div>

      {creating && (
        <div className="card-soft mb-4 grid gap-3 p-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label>Nome*</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Empresa</Label>
            <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>WhatsApp</Label>
            <Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>E-mail</Label>
            <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="flex gap-2 sm:col-span-4">
            <Button size="sm" disabled={form.name.trim().length < 2 || createMutation.isPending} onClick={() => createMutation.mutate()}>
              Salvar lead
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCreating(false)}>Cancelar</Button>
          </div>
        </div>
      )}

      {leads.isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando leads…</p>
      ) : (leads.data?.length ?? 0) === 0 ? (
        <EmptyState title="Nenhum lead encontrado" description="Cadastre manualmente ou publique um quiz para captar." />
      ) : (
        <div className="card-soft overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Lead</th>
                <th className="px-4 py-3 font-medium">Etapa</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Origem</th>
                <th className="px-4 py-3 font-medium">Próxima ação</th>
                <th className="px-4 py-3 font-medium">Valor</th>
                <th className="px-4 py-3 font-medium">Criado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {leads.data?.map((l) => {
                const stage = stageOf(l.stage_id);
                return (
                  <tr key={l.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate({ search: { lead: l.id } })}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{l.name}</p>
                      <p className="text-xs text-muted-foreground">{l.company ?? l.email ?? l.whatsapp ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3">{stage ? <StageBadge name={stage.name} color={stage.color} /> : "—"}</td>
                    <td className="px-4 py-3">
                      <span className="font-medium tabular-nums">{l.score ?? 0}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{l.classification ?? ""}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{l.source ?? "—"}</td>
                    <td className="px-4 py-3">
                      <p className="truncate">{l.next_action ?? "—"}</p>
                      {l.next_action_at && <PriorityBadge dueAt={l.next_action_at} />}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <DealValueField leadId={l.id} value={l.deal_value} />
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{relativeTime(l.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <DeleteLeadButton leadId={l.id} leadName={l.name} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {leadParam && <LeadDrawer id={leadParam} onClose={() => navigate({ search: {} })} />}
    </AppShell>
  );
}
