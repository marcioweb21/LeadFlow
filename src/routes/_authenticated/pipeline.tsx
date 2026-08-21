import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Eye } from "lucide-react";
import { AppShell, workspaceQuery } from "@/components/app-shell";
import { listLeads, moveLeadStage } from "@/lib/crm.functions";
import { getPriority } from "@/lib/pipeline-config";
import { PipelineMetaDialog } from "@/components/pipeline-meta-dialog";
import { LeadDrawer } from "@/components/lead-drawer";
import { PipelineToolbar, type PipelineFilters } from "@/components/pipeline/pipeline-toolbar";
import { PipelineColumn } from "@/components/pipeline/pipeline-column";
import { PipelineLegend } from "@/components/pipeline/pipeline-legend";
import type { PipelineLead } from "@/components/pipeline/pipeline-card";

export const Route = createFileRoute("/_authenticated/pipeline")({
  head: () => ({
    meta: [
      { title: "Pipeline inteligente — Operação Comercial" },
      { name: "description", content: "Kanban comercial com 11 etapas, automação de próxima ação e valores por etapa." },
      { property: "og:title", content: "Pipeline inteligente" },
      { property: "og:description", content: "Kanban com automação de próxima ação a cada movimento de card." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PipelinePage,
});

function PipelinePage() {
  const queryClient = useQueryClient();
  const fetchLeads = useServerFn(listLeads);
  const move = useServerFn(moveLeadStage);

  const [openLead, setOpenLead] = useState<string | null>(null);
  const [filters, setFilters] = useState<PipelineFilters>({ search: "", ownerId: "all", stageId: "all", onlyOverdue: false });

  const workspace = useQuery(workspaceQuery);
  const leads = useQuery({ queryKey: ["leads", ""], queryFn: () => fetchLeads({ data: {} }) });

  const moveMutation = useMutation({
    mutationFn: (vars: { leadId: string; stageId: string }) => move({ data: vars }),
    onSuccess: () => {
      toast.success("Card movido — nova ação criada automaticamente");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stages = workspace.data?.stages ?? [];
  const members = workspace.data?.members ?? [];

  const owners = useMemo(
    () => members.map((m: any) => ({ id: m.id as string, name: (m.full_name || m.email || "Sem nome") as string })),
    [members],
  );

  const allLeads = (leads.data ?? []) as PipelineLead[];

  const visibleLeads = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    return allLeads.filter((lead) => {
      if (filters.ownerId !== "all" && lead.owner_id !== filters.ownerId) return false;
      if (filters.onlyOverdue && getPriority(lead.next_action_at) !== "overdue") return false;
      if (term) {
        const haystack = `${lead.name} ${lead.company ?? ""} ${lead.source ?? ""}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [allLeads, filters]);

  const visibleStages = filters.stageId === "all" ? stages : stages.filter((s: any) => s.id === filters.stageId);

  return (
    <AppShell
      title="Pipeline Inteligente"
      subtitle="Acompanhe seus leads e mova pelas etapas do funil"
      actions={<PipelineToolbar filters={filters} onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))} owners={owners} stages={stages as any} />}
    >
      <div className="mb-4 flex items-center justify-end gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
          <Eye className="h-3.5 w-3.5" />
          Visão: {filters.ownerId === "all" ? "Todos" : (owners.find((o) => o.id === filters.ownerId)?.name ?? "Todos")}
        </span>
        <PipelineMetaDialog pipelineId={workspace.data?.pipelineId ?? null} />
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {visibleStages.map((stage: any) => (
          <PipelineColumn
            key={stage.id}
            name={stage.name}
            color={stage.color}
            stageKey={stage.key}
            leads={visibleLeads.filter((l: any) => l.stage_id === stage.id)}
            onDropLead={(leadId) => moveMutation.mutate({ leadId, stageId: stage.id })}
            onOpenLead={(leadId) => setOpenLead(leadId)}
          />
        ))}
      </div>

      <PipelineLegend owners={owners} />

      {openLead && <LeadDrawer id={openLead} onClose={() => setOpenLead(null)} />}
    </AppShell>
  );
}
