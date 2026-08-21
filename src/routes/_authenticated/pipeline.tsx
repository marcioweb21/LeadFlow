import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Search,
  ChevronDown,
  SlidersHorizontal,
  MoreHorizontal,
  MoreVertical,
  Users,
  CalendarDays,
  UserPlus,
  Wallet,
} from "lucide-react";
import { AppShell, workspaceQuery } from "@/components/app-shell";
import { formatCurrency } from "@/components/ui-bits";
import { listLeads, moveLeadStage, updateLead } from "@/lib/crm.functions";
import { getPriority, PRIORITY_META, STAGE_DOT } from "@/lib/pipeline-config";
import { WhatsappButton } from "@/components/whatsapp-button";
import { DealValueField, DeleteLeadButton } from "@/components/lead-actions";
import { PersonAvatar, StatusBadge } from "@/components/pipeline/avatar-bits";
import { cn } from "@/lib/utils";
import { PipelineMetaDialog } from "@/components/pipeline-meta-dialog";
import { LeadDrawer } from "@/components/lead-drawer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/_authenticated/pipeline")({
  head: () => ({
    meta: [
      { title: "Pipeline inteligente — Operação Comercial" },
      { name: "description", content: "Kanban comercial com etapas, responsáveis, valores e próxima ação automática." },
      { property: "og:title", content: "Pipeline inteligente" },
      { property: "og:description", content: "Kanban com automação de próxima ação a cada movimento de card." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PipelinePage,
});

type Lead = Awaited<ReturnType<typeof listLeads>>[number];
type View = "all" | "mine" | "unassigned";

function ControlButton({
  children,
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm text-foreground shadow-none transition-colors hover:bg-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}

function formatMeeting(value: string | null | undefined) {
  if (!value) return null;
  return new Date(value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(", ", " às ");
}

function PipelinePage() {
  const queryClient = useQueryClient();
  const fetchLeads = useServerFn(listLeads);
  const move = useServerFn(moveLeadStage);
  const patchLead = useServerFn(updateLead);

  const [openLead, setOpenLead] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [view, setView] = useState<View>("all");
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [more, setMore] = useState({ source: "", minScore: "", minValue: "", overdueOnly: false, withMeeting: false });

  const workspace = useQuery(workspaceQuery);
  const leads = useQuery({ queryKey: ["leads", ""], queryFn: () => fetchLeads({ data: {} }) });

  const members = workspace.data?.members ?? [];
  const meId = workspace.data?.profile?.id ?? null;
  const stages = workspace.data?.stages ?? [];
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const moveMutation = useMutation({
    mutationFn: (vars: { leadId: string; stageId: string }) => move({ data: vars }),
    onSuccess: () => {
      toast.success("Card movido — nova ação criada automaticamente");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const assignMutation = useMutation({
    mutationFn: (vars: { leadId: string; ownerId: string | null }) =>
      patchLead({ data: { id: vars.leadId, patch: { owner_id: vars.ownerId } } }),
    onSuccess: () => {
      toast.success("Responsável atualizado");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (leads.data ?? []).filter((lead) => {
      if (term) {
        const hay = `${lead.name ?? ""} ${lead.company ?? ""} ${lead.email ?? ""} ${lead.whatsapp ?? ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      if (ownerFilter === "none" ? lead.owner_id : ownerFilter !== "all" && lead.owner_id !== ownerFilter) return false;
      if (stageFilter !== "all" && lead.stage_id !== stageFilter) return false;
      if (view === "mine" && lead.owner_id !== meId) return false;
      if (view === "unassigned" && lead.owner_id) return false;
      if (more.source && !(lead.source ?? "").toLowerCase().includes(more.source.toLowerCase())) return false;
      if (more.minScore && Number(lead.score ?? 0) < Number(more.minScore)) return false;
      if (more.minValue && Number(lead.deal_value ?? 0) < Number(more.minValue)) return false;
      if (more.overdueOnly && getPriority(lead.next_action_at) !== "overdue") return false;
      if (more.withMeeting && !lead.meeting_at) return false;
      return true;
    });
  }, [leads.data, search, ownerFilter, stageFilter, view, meId, more]);

  const visibleStages = stageFilter === "all" ? stages : stages.filter((s) => s.id === stageFilter);

  const legendOwners = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lead of filtered) if (lead.owner_id) counts.set(lead.owner_id, (counts.get(lead.owner_id) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => memberById.get(id)).filter(Boolean);
  }, [filtered, memberById]);

  const viewLabel = view === "all" ? "Todos" : view === "mine" ? "Meus leads" : "Sem responsável";

  const headerActions = (
    <div className="flex items-center gap-2">
      <div className="relative hidden md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar lead..."
          className="h-9 w-56 rounded-lg pl-9"
        />
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ControlButton>
            {ownerFilter === "all" ? "Responsável" : ownerFilter === "none" ? "Sem responsável" : memberById.get(ownerFilter)?.full_name ?? "Responsável"}
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </ControlButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => setOwnerFilter("all")}>Todos os responsáveis</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setOwnerFilter("none")}>Sem responsável</DropdownMenuItem>
          <DropdownMenuSeparator />
          {members.map((m) => (
            <DropdownMenuItem key={m.id} onSelect={() => setOwnerFilter(m.id)}>
              <PersonAvatar id={m.id} name={m.full_name ?? m.email} className="mr-2 h-5 w-5" />
              {m.full_name ?? m.email}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ControlButton className="hidden lg:inline-flex">
            {stageFilter === "all" ? "Todas as etapas" : stages.find((s) => s.id === stageFilter)?.name}
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </ControlButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-80 w-56 overflow-y-auto">
          <DropdownMenuItem onSelect={() => setStageFilter("all")}>Todas as etapas</DropdownMenuItem>
          <DropdownMenuSeparator />
          {stages.map((s) => (
            <DropdownMenuItem key={s.id} onSelect={() => setStageFilter(s.id)}>
              <span className={cn("mr-2 h-2 w-2 rounded-full", STAGE_DOT[s.color] ?? "bg-slate-400")} />
              {s.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Popover>
        <PopoverTrigger asChild>
          <ControlButton className="hidden lg:inline-flex">
            <SlidersHorizontal className="h-4 w-4 text-muted-foreground" /> Mais filtros
          </ControlButton>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Origem / campanha</Label>
            <Input value={more.source} onChange={(e) => setMore((s) => ({ ...s, source: e.target.value }))} placeholder="Ex.: FB, Quiz" className="h-9" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Score mínimo</Label>
              <Input type="number" value={more.minScore} onChange={(e) => setMore((s) => ({ ...s, minScore: e.target.value }))} className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Valor mínimo</Label>
              <Input type="number" value={more.minValue} onChange={(e) => setMore((s) => ({ ...s, minValue: e.target.value }))} className="h-9" />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs">Somente atrasados</Label>
            <Switch checked={more.overdueOnly} onCheckedChange={(v) => setMore((s) => ({ ...s, overdueOnly: v }))} />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs">Com reunião marcada</Label>
            <Switch checked={more.withMeeting} onCheckedChange={(v) => setMore((s) => ({ ...s, withMeeting: v }))} />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => setMore({ source: "", minScore: "", minValue: "", overdueOnly: false, withMeeting: false })}
          >
            Limpar filtros
          </Button>
        </PopoverContent>
      </Popover>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ControlButton className="px-2" aria-label="Mais opções">
            <MoreHorizontal className="h-4 w-4" />
          </ControlButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => leads.refetch()}>Atualizar pipeline</DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              setSearch("");
              setOwnerFilter("all");
              setStageFilter("all");
              setView("all");
              setMore({ source: "", minScore: "", minValue: "", overdueOnly: false, withMeeting: false });
            }}
          >
            Redefinir visualização
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  const renderCard = (lead: Lead) => {
    const priority = getPriority(lead.next_action_at);
    const meta = PRIORITY_META[priority];
    const meeting = formatMeeting(lead.meeting_at ?? lead.scheduled_at);
    const stage = stages.find((s) => s.id === lead.stage_id);
    const phone = (lead.whatsapp ?? "").replace(/\D/g, "");

    return (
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
        className={cn(
          "cursor-grab rounded-[10px] border border-border/80 border-l-[3px] bg-card p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_2px_8px_rgba(16,24,40,0.08)] active:cursor-grabbing",
          stageBorder(stage?.key),
        )}
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold leading-tight">{lead.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{lead.source ?? lead.company ?? "—"}</p>
          </div>
          <span onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Ações do lead"
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onSelect={() => setOpenLead(lead.id)}>Visualizar lead</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setOpenLead(lead.id)}>Editar lead</DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Alterar responsável</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
                    <DropdownMenuItem onSelect={() => assignMutation.mutate({ leadId: lead.id, ownerId: null })}>
                      Remover responsável
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {members.map((m) => (
                      <DropdownMenuItem key={m.id} onSelect={() => assignMutation.mutate({ leadId: lead.id, ownerId: m.id })}>
                        <PersonAvatar id={m.id} name={m.full_name ?? m.email} className="mr-2 h-5 w-5" />
                        {m.full_name ?? m.email}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Alterar etapa</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
                    {stages.map((s) => (
                      <DropdownMenuItem key={s.id} onSelect={() => moveMutation.mutate({ leadId: lead.id, stageId: s.id })}>
                        <span className={cn("mr-2 h-2 w-2 rounded-full", stageDot(s.key, s.color))} />
                        {s.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuItem onSelect={() => setOpenLead(lead.id)}>Agendar reunião</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setOpenLead(lead.id)}>Criar tarefa</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setOpenLead(lead.id)}>Conversar no WhatsApp</DropdownMenuItem>
                {phone && (
                  <DropdownMenuItem
                    onSelect={() => window.open(`https://wa.me/${phone}?call=1`, "_blank", "noopener")}
                  >
                    Ligar pelo WhatsApp
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setOpenLead(lead.id)}>Ver respostas do quiz</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setOpenLead(lead.id)}>Ver timeline</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <StatusBadge classification={lead.classification} />
          <span className="text-[11px] text-muted-foreground">• Score {lead.score ?? 0}</span>
        </div>

        {Number(lead.deal_value ?? 0) > 0 && (
          <div className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold" onClick={(e) => e.stopPropagation()}>
            <Wallet className="h-3.5 w-3.5 text-emerald-600" />
            <DealValueField leadId={lead.id} value={lead.deal_value} className="text-[12px]" />
          </div>
        )}

        <div className="mt-3">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Responsável</p>
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <OwnerPicker
                members={members}
                ownerId={lead.owner_id}
                onSelect={(ownerId) => assignMutation.mutate({ leadId: lead.id, ownerId })}
              />
            </div>
            <span onClick={(e) => e.stopPropagation()}>
              <WhatsappButton leadId={lead.id} size="icon" variant="ghost" iconOnly className="h-7 w-7 text-muted-foreground" />
            </span>
          </div>
        </div>

        {meeting && (
          <div className="mt-3">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Reunião</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px]">
              <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" /> {meeting}
            </p>
          </div>
        )}

        {lead.next_action && (
          <div className="mt-3">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Próxima ação</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px]">
                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{lead.next_action}</span>
              </p>
              <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium", meta.text)}>
                <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
                {meta.label}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };


  return (
    <AppShell title="Pipeline Inteligente" subtitle="Acompanhe seus leads e mova pelas etapas do funil" actions={headerActions} fullBleed>
      <div className="flex h-full min-h-0 flex-col bg-muted/40">
        <div className="flex items-center justify-end gap-2 px-4 py-3 lg:px-6">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <ControlButton>
                <Users className="h-4 w-4 text-muted-foreground" /> Visão: {viewLabel}
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </ControlButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Visualizar</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setView("all")}>Todos</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setView("mine")}>Meus leads</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setView("unassigned")}>Sem responsável</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <PipelineMetaDialog pipelineId={workspace.data?.pipelineId ?? null} />
        </div>

        <div className="min-h-0 flex-1 overflow-x-auto px-4 pb-4 lg:px-6">
          <div className="flex h-full min-w-max gap-4">
            {visibleStages.map((stage) => {
              const items = filtered.filter((l) => l.stage_id === stage.id);
              const total = items.reduce((sum, l) => sum + Number(l.deal_value ?? 0), 0);
              return (
                <div
                  key={stage.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(stage.id);
                  }}
                  onDragLeave={() => setDragOver((s) => (s === stage.id ? null : s))}
                  onDrop={(e) => {
                    setDragOver(null);
                    const leadId = e.dataTransfer.getData("text/lead");
                    if (leadId) moveMutation.mutate({ leadId, stageId: stage.id });
                  }}
                  className={cn(
                    "flex h-full w-[288px] shrink-0 flex-col rounded-xl border transition-colors",
                    dragOver === stage.id ? "border-primary bg-primary/5" : "border-transparent",
                  )}
                >
                  <div className="px-1 pb-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className={cn("h-2 w-2 rounded-full", STAGE_DOT[stage.color] ?? "bg-slate-400")} />
                      <p className="truncate text-[13px] font-semibold">{stage.name}</p>
                      <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground ring-1 ring-border">
                        {items.length}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">{formatCurrency(total)}</p>
                  </div>
                  <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                    {items.map(renderCard)}
                    {items.length === 0 && (
                      <div className="rounded-[10px] border border-dashed border-border py-8 text-center text-[11px] text-muted-foreground">
                        Vazio
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border bg-card px-4 py-2.5 text-[11px] text-muted-foreground lg:px-6">
          <div className="flex items-center gap-3">
            <span className="font-medium">Legenda de status:</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" />Desqualificado</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Morno</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-sky-500" />Nurture</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Quente</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="font-medium">Legenda de responsáveis:</span>
            {legendOwners.slice(0, 3).map(
              (m) =>
                m && (
                  <span key={m.id} className="inline-flex items-center gap-1.5">
                    <PersonAvatar id={m.id} name={m.full_name ?? m.email} className="h-5 w-5" />
                    {m.full_name ?? m.email}
                  </span>
                ),
            )}
            {legendOwners.length > 3 && <span>+{legendOwners.length - 3} outros</span>}
            {legendOwners.length === 0 && <span>Nenhum lead atribuído</span>}
          </div>
        </div>
      </div>

      {openLead && <LeadDrawer id={openLead} onClose={() => setOpenLead(null)} />}
    </AppShell>
  );
}
