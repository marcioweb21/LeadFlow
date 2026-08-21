import { formatCurrency } from "@/components/ui-bits";
import { STAGE_DOT } from "@/lib/pipeline-config";
import { PipelineCard, type PipelineLead } from "@/components/pipeline/pipeline-card";
import { cn } from "@/lib/utils";

export function PipelineColumn({
  name,
  color,
  stageKey,
  leads,
  onDropLead,
  onOpenLead,
}: {
  name: string;
  color?: string | null;
  stageKey: string;
  leads: PipelineLead[];
  onDropLead: (leadId: string) => void;
  onOpenLead: (leadId: string) => void;
}) {
  const total = leads.reduce((sum, l) => sum + Number(l.deal_value ?? 0), 0);

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const leadId = e.dataTransfer.getData("text/lead");
        if (leadId) onDropLead(leadId);
      }}
      className="flex w-[19rem] shrink-0 flex-col rounded-2xl bg-muted/40 p-3"
    >
      <div className="flex items-center gap-2">
        <span className={cn("h-2 w-2 rounded-full", STAGE_DOT[color ?? "slate"] ?? "bg-slate-400")} />
        <p className="truncate text-sm font-semibold">{name}</p>
        <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
          {leads.length}
        </span>
      </div>
      <p className="mt-1 text-xs tabular-nums text-muted-foreground">{formatCurrency(total)}</p>

      <div className="mt-3 space-y-2.5">
        {leads.map((lead) => (
          <PipelineCard key={lead.id} lead={lead} stageKey={stageKey} onOpen={() => onOpenLead(lead.id)} />
        ))}
        {leads.length === 0 && <p className="py-10 text-center text-xs text-muted-foreground">Vazio</p>}
      </div>
    </div>
  );
}
