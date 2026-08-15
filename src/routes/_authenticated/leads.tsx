import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Search, X } from "lucide-react";
import { z } from "zod";
import { AppShell, workspaceQuery } from "@/components/app-shell";
import { EmptyState, PriorityBadge, StageBadge, formatCurrency, formatDateTime, relativeTime } from "@/components/ui-bits";
import { listLeads, getLead, createLead, updateLead, moveLeadStage, listLossReasons, completeTask } from "@/lib/crm.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WhatsappButton } from "@/components/whatsapp-button";
import { DealValueField, DeleteLeadButton } from "@/components/lead-actions";
import { cn } from "@/lib/utils";

const searchSchema = z.object({ lead: z.string().optional() });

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
  const { lead: leadParam } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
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

function LeadDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const fetchLead = useServerFn(getLead);
  const move = useServerFn(moveLeadStage);
  const update = useServerFn(updateLead);
  const done = useServerFn(completeTask);
  const fetchReasons = useServerFn(listLossReasons);

  const workspace = useQuery(workspaceQuery);
  const { data, isLoading } = useQuery({ queryKey: ["lead", id], queryFn: () => fetchLead({ data: { id } }) });
  const reasons = useQuery({ queryKey: ["loss-reasons"], queryFn: () => fetchReasons() });
  const [meeting, setMeeting] = useState("");

  const invalidate = () => queryClient.invalidateQueries();

  const moveMutation = useMutation({
    mutationFn: (vars: { stageId: string; lossReasonId?: string; dealValue?: number }) =>
      move({ data: { leadId: id, stageId: vars.stageId, lossReasonId: vars.lossReasonId ?? null, dealValue: vars.dealValue ?? null } }),
    onSuccess: () => {
      toast.success("Etapa atualizada — próxima ação recalculada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const meetingMutation = useMutation({
    mutationFn: () => update({ data: { id, patch: { meeting_at: new Date(meeting).toISOString() } } }),
    onSuccess: () => {
      toast.success("Reunião agendada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const doneMutation = useMutation({
    mutationFn: (taskId: string) => done({ data: { id: taskId } }),
    onSuccess: () => {
      toast.success("Ação concluída");
      invalidate();
    },
  });

  const lead = data?.lead;
  const currentStage = workspace.data?.stages.find((s) => s.id === lead?.stage_id);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-foreground/20" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-card p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">{isLoading ? "Carregando…" : lead?.name}</h2>
            <p className="text-sm text-muted-foreground">{lead?.company ?? "Sem empresa"}</p>
          </div>
          <div className="flex items-center gap-2">
            {lead && <WhatsappButton leadId={lead.id} />}
            {lead && <DeleteLeadButton leadId={lead.id} leadName={lead.name} onDeleted={onClose} />}
            <button onClick={onClose} className="rounded-md p-2 hover:bg-muted" aria-label="Fechar">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {lead && (
          <div className="mt-5 space-y-6">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Info label="WhatsApp" value={lead.whatsapp} />
              <Info label="E-mail" value={lead.email} />
              <Info label="Instagram" value={lead.instagram} />
              <Info label="Origem" value={lead.source} />
              <Info label="Score" value={`${lead.score ?? 0} · ${lead.classification ?? "—"}`} />
              <div>
                <p className="text-xs text-muted-foreground">Valor</p>
                <DealValueField leadId={lead.id} value={lead.deal_value} />
              </div>
              <Info label="Reunião" value={formatDateTime(lead.meeting_at)} />
              <Info label="UTM source" value={lead.utm_source} />
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Etapa do funil</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {workspace.data?.stages.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => moveMutation.mutate({ stageId: s.id })}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs transition-colors",
                      s.id === currentStage?.id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
                    )}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
              {currentStage?.key === "perdido" && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {reasons.data?.map((r) => (
                    <button
                      key={r.id}
                      className="rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted"
                      onClick={() => moveMutation.mutate({ stageId: currentStage.id, lossReasonId: r.id })}
                    >
                      {r.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="card-soft p-4">
              <p className="text-sm font-medium">Próxima ação</p>
              <p className="mt-1 text-sm text-muted-foreground">{lead.next_action ?? "Nenhuma ação pendente"}</p>
              {lead.next_action_at && (
                <div className="mt-2 flex items-center gap-3">
                  <PriorityBadge dueAt={lead.next_action_at} />
                  <span className="text-xs text-muted-foreground">{formatDateTime(lead.next_action_at)}</span>
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Agendar reunião</Label>
                  <Input type="datetime-local" value={meeting} onChange={(e) => setMeeting(e.target.value)} className="h-9" />
                </div>
                <Button size="sm" variant="outline" disabled={!meeting} onClick={() => meetingMutation.mutate()}>
                  Salvar
                </Button>
              </div>
            </div>

            {data.tasks.filter((t) => t.status === "pending").length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tarefas abertas</p>
                <div className="mt-2 space-y-2">
                  {data.tasks
                    .filter((t) => t.status === "pending")
                    .map((t) => (
                      <div key={t.id} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
                        <span className="flex-1">{t.title}</span>
                        <PriorityBadge dueAt={t.due_at} />
                        <Button size="sm" variant="outline" onClick={() => doneMutation.mutate(t.id)}>Concluir</Button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {data.submissions.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Respostas do quiz</p>
                <div className="mt-2 space-y-2">
                  {data.submissions.map((s) => (
                    <div key={s.id} className="rounded-lg border border-border p-3 text-sm">
                      <p className="font-medium">
                        Score {s.score} · {s.classification}
                      </p>
                      <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                        {Array.isArray(s.answers) &&
                          (s.answers as { question: string; answer: string }[]).map((a, i) => (
                            <li key={i}>
                              <span className="font-medium text-foreground">{a.question}:</span> {a.answer}
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Timeline</p>
              <ol className="mt-2 space-y-3 border-l border-border pl-4">
                {data.activities.map((a) => (
                  <li key={a.id} className="relative text-sm">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                    <p>{a.title}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="truncate">{value || "—"}</p>
    </div>
  );
}
