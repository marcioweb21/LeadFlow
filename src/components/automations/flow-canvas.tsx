import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Crosshair, Maximize2, MoreHorizontal, Minus, Plus, Workflow } from "lucide-react";
import { fallbackDefinition, summarizeStep } from "./step-catalog";

export interface FlowStep {
  id: string;
  name: string;
  step_type: string;
  position: number;
  is_active: boolean | null;
  description: string | null;
  configuration: unknown;
}

const NODE_WIDTH = 288;
const NODE_HEIGHT = 92;
const GAP_Y = 72;

interface FlowCanvasProps {
  triggerLabel: string;
  steps: FlowStep[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDuplicate: (step: FlowStep) => void;
  onDelete: (step: FlowStep) => void;
  onToggleActive: (step: FlowStep) => void;
  footer?: React.ReactNode;
}

export function FlowCanvas({
  triggerLabel,
  steps,
  selectedId,
  onSelect,
  onDuplicate,
  onDelete,
  onToggleActive,
  footer,
}: FlowCanvasProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(
    () => [{ kind: "trigger" as const }, ...steps.map((s) => ({ kind: "step" as const, step: s }))],
    [steps],
  );

  const contentHeight = rows.length * (NODE_HEIGHT + GAP_Y) + 160;

  const center = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const fit = Math.min(1, (el.clientHeight - 80) / contentHeight);
    const next = Math.max(0.4, Math.min(1, Number(fit.toFixed(2))));
    setScale(next);
    setOffset({ x: (el.clientWidth - NODE_WIDTH * next) / 2, y: 32 });
  }, [contentHeight]);

  useEffect(() => {
    center();
    // recentraliza quando o número de etapas muda de forma relevante
  }, [center]);

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-node]")) return;
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    setOffset({ x: d.ox + (e.clientX - d.x), y: d.oy + (e.clientY - d.y) });
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) {
      setOffset((o) => ({ x: o.x - e.deltaX, y: o.y - e.deltaY }));
      return;
    }
    setScale((s) => Math.min(1.6, Math.max(0.35, Number((s - e.deltaY * 0.002).toFixed(2)))));
  };

  return (
    <div className="relative flex h-full min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-muted/30">
      <div
        ref={viewportRef}
        className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        style={{
          backgroundImage:
            "radial-gradient(circle, hsl(var(--border)) 1px, transparent 1px)",
          backgroundSize: `${24 * scale}px ${24 * scale}px`,
          backgroundPosition: `${offset.x}px ${offset.y}px`,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onWheel={onWheel}
      >
        <div
          className="origin-top-left"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
        >
          <div className="flex flex-col items-start" style={{ width: NODE_WIDTH }}>
            {rows.map((row, index) => {
              const isLast = index === rows.length - 1;
              const branch = row.kind === "step" && fallbackDefinition(row.step.step_type).outputs === "branch";
              const terminal = row.kind === "step" && fallbackDefinition(row.step.step_type).outputs === "none";
              return (
                <div key={row.kind === "trigger" ? "trigger" : row.step.id} className="flex flex-col items-center" style={{ width: NODE_WIDTH }}>
                  {row.kind === "trigger" ? (
                    <TriggerNode label={triggerLabel} />
                  ) : (
                    <StepNode
                      step={row.step}
                      selected={selectedId === row.step.id}
                      onSelect={() => onSelect(row.step.id)}
                      onDuplicate={() => onDuplicate(row.step)}
                      onDelete={() => onDelete(row.step)}
                      onToggleActive={() => onToggleActive(row.step)}
                    />
                  )}
                  {!terminal && <Connector branch={branch} dashed={isLast} />}
                </div>
              );
            })}
            {footer ? <div className="mt-2 flex w-full justify-center">{footer}</div> : null}
          </div>
        </div>
      </div>

      {/* Controles do canvas */}
      <div className="absolute bottom-4 left-4 flex items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm">
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Diminuir zoom" onClick={() => setScale((s) => Math.max(0.35, Number((s - 0.1).toFixed(2))))}>
          <Minus className="h-4 w-4" />
        </Button>
        <span className="w-12 text-center text-xs font-medium tabular-nums text-muted-foreground">
          {Math.round(scale * 100)}%
        </span>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Aumentar zoom" onClick={() => setScale((s) => Math.min(1.6, Number((s + 0.1).toFixed(2))))}>
          <Plus className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Redefinir zoom" onClick={() => setScale(1)}>
          <Maximize2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 px-2 text-xs" onClick={center}>
          <Crosshair className="h-3.5 w-3.5" /> Centralizar fluxo
        </Button>
      </div>
    </div>
  );
}

function TriggerNode({ label }: { label: string }) {
  return (
    <div
      data-node
      className="flex items-center gap-3 rounded-xl border border-primary/40 bg-card p-3 shadow-sm"
      style={{ width: NODE_WIDTH, minHeight: NODE_HEIGHT }}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Workflow className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">Gatilho</p>
        <p className="truncate text-sm font-medium">{label}</p>
      </div>
    </div>
  );
}

function StepNode({
  step,
  selected,
  onSelect,
  onDuplicate,
  onDelete,
  onToggleActive,
}: {
  step: FlowStep;
  selected: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onToggleActive: () => void;
}) {
  const def = fallbackDefinition(step.step_type);
  const Icon = def.icon;
  const inactive = step.is_active === false;

  return (
    <div
      data-node
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        "group relative flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 text-left shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/40",
        inactive && "opacity-60",
      )}
      style={{ width: NODE_WIDTH, minHeight: NODE_HEIGHT }}
    >
      <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", def.tone)}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{def.label}</p>
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              inactive ? "bg-muted-foreground/50" : "bg-emerald-500",
            )}
            aria-label={inactive ? "Etapa desativada" : "Etapa ativa"}
          />
        </div>
        <p className="truncate text-sm font-medium">{step.name}</p>
        <p className="truncate text-xs text-muted-foreground">{summarizeStep(step)}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 data-[state=open]:opacity-100"
            aria-label="Ações da etapa"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onSelect={onSelect}>Editar</DropdownMenuItem>
          <DropdownMenuItem onSelect={onDuplicate}>Duplicar</DropdownMenuItem>
          <DropdownMenuItem onSelect={onToggleActive}>{inactive ? "Ativar" : "Desativar"}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={onDelete}>
            Excluir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function Connector({ branch, dashed }: { branch: boolean; dashed: boolean }) {
  if (branch) {
    return (
      <div className="flex flex-col items-center" style={{ height: GAP_Y, width: NODE_WIDTH }}>
        <svg width={NODE_WIDTH} height={GAP_Y} aria-hidden>
          <defs>
            <marker id="arrow-branch" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="fill-border" />
            </marker>
          </defs>
          <path
            d={`M${NODE_WIDTH / 2},0 V20 H${NODE_WIDTH / 4} V${GAP_Y - 6}`}
            className="stroke-border"
            strokeWidth={2}
            fill="none"
            markerEnd="url(#arrow-branch)"
          />
          <path
            d={`M${NODE_WIDTH / 2},0 V20 H${(NODE_WIDTH * 3) / 4} V${GAP_Y - 6}`}
            className="stroke-border"
            strokeWidth={2}
            fill="none"
            markerEnd="url(#arrow-branch)"
          />
        </svg>
        <div className="-mt-5 flex w-full justify-around text-[10px] font-semibold">
          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-500">SIM</span>
          <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-destructive">NÃO</span>
        </div>
      </div>
    );
  }
  return (
    <svg width={NODE_WIDTH} height={GAP_Y} aria-hidden>
      <defs>
        <marker id="arrow-line" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" className="fill-border" />
        </marker>
      </defs>
      <line
        x1={NODE_WIDTH / 2}
        y1={0}
        x2={NODE_WIDTH / 2}
        y2={GAP_Y - 8}
        className="stroke-border"
        strokeWidth={2}
        strokeDasharray={dashed ? "4 4" : undefined}
        markerEnd="url(#arrow-line)"
      />
    </svg>
  );
}
