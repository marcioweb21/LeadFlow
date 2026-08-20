import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AppShell, workspaceQuery } from "@/components/app-shell";
import { PriorityBadge, formatCurrency } from "@/components/ui-bits";
import { listLeads, moveLeadStage } from "@/lib/crm.functions";
import { STAGE_DOT } from "@/lib/pipeline-config";
import { WhatsappButton } from "@/components/whatsapp-button";
import { DealValueField, DeleteLeadButton } from "@/components/lead-actions";
import { cn } from "@/lib/utils";
import { PipelineMetaDialog } from "@/components/pipeline-meta-dialog";
import { LeadDrawer } from "@/components/lead-drawer";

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

  return (
    <AppShell title="Pipeline inteligente" subtitle="Arraste um card e o sistema define a próxima ação do SDR.">
      <div className="mb-4 flex justify-end">
        <PipelineMetaDialog pipelineId={workspace.data?.pipelineId ?? null} />
      </div>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((stage) => {
          const items = (leads.data ?? []).filter((l) => l.stage_id === stage.id);
          const total = items.reduce((sum, l) => sum + Number(l.deal_value ?? 0), 0);
          return (
            <div
              key={stage.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const leadId = e.dataTransfer.getData("text/lead");
                if (leadId) moveMutation.mutate({ leadId, stageId: stage.id });
              }}
              className="w-72 shrink-0 rounded-xl bg-muted/50 p-3"
            >
              <div className="mb-3 flex items-center gap-2">
                <span className={cn("h-2 w-2 rounded-full", STAGE_DOT[stage.color] ?? "bg-slate-400")} />
                <p className="text-sm font-medium">{stage.name}</p>
                <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{items.length}</span>
              </div>
              {total > 0 && <p className="mb-2 text-xs text-muted-foreground">{formatCurrency(total)}</p>}
              <div className="space-y-2">
                {items.map((lead) => (
                  <div
                    key={lead.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setOpenLead(lead.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setOpenLead(lead.id);
                    }}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/lead", lead.id)}
                    className="card-soft block cursor-grab p-3 active:cursor-grabbing"
                  >
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{lead.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{lead.company ?? lead.source ?? "—"}</p>
                      </div>
                      <span onClick={(e) => e.stopPropagation()}>
                        <DeleteLeadButton leadId={lead.id} leadName={lead.name} className="p-1" />
                      </span>
                    </div>
                    <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                      <DealValueField leadId={lead.id} value={lead.deal_value} className="text-xs" />
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium">{lead.classification ?? "sem score"}</span>
                      <span className="flex items-center gap-1">
                        <PriorityBadge dueAt={lead.next_action_at} />
                        <WhatsappButton leadId={lead.id} size="icon" variant="ghost" iconOnly className="h-6 w-6" />
                      </span>
                    </div>
                  </div>
                ))}
                {items.length === 0 && <p className="py-4 text-center text-xs text-muted-foreground">Vazio</p>}
              </div>
            </div>
          );
        })}
      </div>
      {openLead && <LeadDrawer id={openLead} onClose={() => setOpenLead(null)} />}
    </AppShell>
  );
}
