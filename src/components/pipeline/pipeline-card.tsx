import { CalendarDays, CheckCircle2, MoreHorizontal, Timer } from "lucide-react";
import { getPriority, PRIORITY_META } from "@/lib/pipeline-config";
import { formatDateTime } from "@/components/ui-bits";
import { DealValueField, DeleteLeadButton } from "@/components/lead-actions";
import { WhatsappButton } from "@/components/whatsapp-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OwnerAvatar, statusTone, toneClasses } from "@/components/pipeline/pipeline-bits";
import { cn } from "@/lib/utils";

export type PipelineLead = {
  id: string;
  name: string;
  company?: string | null;
  source?: string | null;
  score?: number | null;
  classification?: string | null;
  deal_value?: number | null;
  next_action?: string | null;
  next_action_at?: string | null;
  meeting_at?: string | null;
  owner_id?: string | null;
  owner_name?: string | null;
};

/** Remove emojis do início do texto — o card já usa ícone próprio. */
function cleanAction(text: string | null | undefined) {
  return (text ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
}

export function PipelineCard({
  lead,
  stageKey,
  onOpen,
}: {
  lead: PipelineLead;
  stageKey: string;
  onOpen: () => void;
}) {
  const tone = toneClasses(statusTone(lead.classification));
  const priority = getPriority(lead.next_action_at);
  const priorityMeta = PRIORITY_META[priority];
  const isDone = stageKey === "reuniao_realizada" || stageKey === "ganho";
  const showMeeting = Boolean(lead.meeting_at) && (stageKey === "confirmado" || stageKey === "agendado");

  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
      }}
      onDragStart={(e) => e.dataTransfer.setData("text/lead", lead.id)}
      className="group relative cursor-grab overflow-hidden rounded-xl border border-border bg-card pl-3 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing"
    >
      <span className={cn("absolute inset-y-0 left-0 w-1", tone.bar)} aria-hidden />

      <div className="p-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight">{lead.name}</p>
            <p className="truncate text-xs text-muted-foreground">{lead.company ?? lead.source ?? "—"}</p>
          </div>
          <span onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label={`Ações do lead ${lead.name}`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs">Ações rápidas</DropdownMenuLabel>
                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="p-0 focus:bg-transparent">
                  <WhatsappButton leadId={lead.id} variant="ghost" size="sm" className="w-full justify-start" />
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="focus:bg-transparent">
                  <DealValueField leadId={lead.id} value={lead.deal_value} className="text-sm" />
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="p-0 focus:bg-transparent">
                  <DeleteLeadButton leadId={lead.id} leadName={lead.name} variant="button" className="w-full justify-start" />
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium", tone.chip)}>
            <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
            {lead.classification ?? "Sem score"}
          </span>
          <span className="text-muted-foreground">• Score {lead.score ?? 0}</span>
        </div>

        <div className="mt-3 border-t border-border/70 pt-2">
          {showMeeting ? (
            <>
              <p className="text-[11px] text-muted-foreground">Reunião</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                {formatDateTime(lead.meeting_at)}
              </p>
            </>
          ) : (
            <>
              <p className="text-[11px] text-muted-foreground">Responsável</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium">
                <OwnerAvatar name={lead.owner_name} />
                <span className="truncate">{lead.owner_name ?? "Sem responsável"}</span>
              </p>
            </>
          )}
        </div>

        {isDone ? (
          <div className="mt-2 border-t border-border/70 pt-2">
            <p className="text-[11px] text-muted-foreground">Resultado</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {stageKey === "ganho" ? "Negócio ganho" : "Reunião realizada"}
            </p>
          </div>
        ) : (
          lead.next_action && (
            <div className="mt-2 border-t border-border/70 pt-2">
              <p className="text-[11px] text-muted-foreground">Próxima ação</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
                  <Timer className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{cleanAction(lead.next_action)}</span>
                </span>
                {priority !== "none" && (
                  <span className={cn("flex shrink-0 items-center gap-1 text-[11px] font-medium", priorityMeta.text)}>
                    <span className={cn("h-1.5 w-1.5 rounded-full", priorityMeta.dot)} />
                    {priorityMeta.label}
                  </span>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
