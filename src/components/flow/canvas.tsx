import { useCallback, useMemo, useRef, useState } from "react";
import { Maximize2, ZoomIn, ZoomOut, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BLOCK_ICONS } from "./builder";
import { BLOCK_LABELS, blockTitle, flatBlocks, QUESTION_TYPES, type FlowBlock, type FlowDoc } from "@/lib/flow/types";
import { resolveTarget } from "@/lib/flow/engine";

const NODE_W = 240;
const NODE_H = 92;
const GAP_X = 120;
const GAP_Y = 40;

interface Edge {
  from: string;
  to: string;
  label?: string;
  tone: "default" | "yes" | "maybe" | "no";
}

function toneColor(tone: Edge["tone"]) {
  return tone === "yes" ? "#16a34a" : tone === "no" ? "#dc2626" : tone === "maybe" ? "#d97706" : "#94a3b8";
}

function guessTone(label: string): Edge["tone"] {
  const l = label.toLowerCase();
  if (/^s(im)?$|verdadeir/.test(l)) return "yes";
  if (/^n(ão|ao)$|fals/.test(l)) return "no";
  if (/certeza|talvez|avali/.test(l)) return "maybe";
  return "default";
}

export function computeEdges(doc: FlowDoc): Edge[] {
  const edges: Edge[] = [];
  const flat = flatBlocks(doc);
  for (const { block } of flat) {
    if (block.kind === "question" && block.options.length) {
      for (const o of block.options) {
        const target = resolveTarget(doc, block.id, o.next ?? block.next ?? null);
        if (target) edges.push({ from: block.id, to: target, label: o.label, tone: guessTone(o.label) });
      }
      continue;
    }
    if (block.kind === "condition") {
      const t = resolveTarget(doc, block.id, block.thenNext ?? null);
      if (t) edges.push({ from: block.id, to: t, label: "Verdadeiro", tone: "yes" });
      const f = resolveTarget(doc, block.id, block.elseNext ?? null);
      if (f) edges.push({ from: block.id, to: f, label: "Falso", tone: "no" });
      continue;
    }
    if (block.kind === "end") continue;
    const next = resolveTarget(doc, block.id, block.next ?? null);
    if (next) edges.push({ from: block.id, to: next, tone: "default" });
  }
  return edges;
}

export function autoLayout(doc: FlowDoc): Record<string, { x: number; y: number }> {
  const flat = flatBlocks(doc);
  const edges = computeEdges(doc);
  const depth = new Map<string, number>();
  const first = flat[0]?.block.id;
  if (first) depth.set(first, 0);
  for (let i = 0; i < flat.length + 2; i++) {
    for (const e of edges) {
      const d = depth.get(e.from);
      if (d === undefined) continue;
      if ((depth.get(e.to) ?? -1) < d + 1) depth.set(e.to, d + 1);
    }
  }
  flat.forEach(({ block }, i) => {
    if (!depth.has(block.id)) depth.set(block.id, i);
  });
  const byColumn = new Map<number, string[]>();
  for (const { block } of flat) {
    const d = depth.get(block.id) ?? 0;
    byColumn.set(d, [...(byColumn.get(d) ?? []), block.id]);
  }
  const positions: Record<string, { x: number; y: number }> = {};
  for (const [col, ids] of byColumn) {
    ids.forEach((id, row) => {
      positions[id] = { x: 60 + col * (NODE_W + GAP_X), y: 60 + row * (NODE_H + GAP_Y) };
    });
  }
  return positions;
}

interface Props {
  doc: FlowDoc;
  onChange: (doc: FlowDoc) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function FlowCanvas({ doc, onChange, selectedId, onSelect }: Props) {
  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const panRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const positions = useMemo(() => {
    const auto = autoLayout(doc);
    return { ...auto, ...(doc.positions ?? {}) };
  }, [doc]);

  const edges = useMemo(() => computeEdges(doc), [doc]);
  const flat = useMemo(() => flatBlocks(doc), [doc]);

  const bounds = useMemo(() => {
    const xs = Object.values(positions).map((p) => p.x);
    const ys = Object.values(positions).map((p) => p.y);
    return { w: Math.max(...xs, 0) + NODE_W + 120, h: Math.max(...ys, 0) + NODE_H + 120 };
  }, [positions]);

  const organize = () => onChange({ ...doc, positions: autoLayout(doc) });
  const fit = () => {
    setZoom(0.6);
    setPan({ x: 0, y: 0 });
  };

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (dragRef.current) {
        const { id, dx, dy } = dragRef.current;
        const x = (e.clientX - dx) / zoom;
        const y = (e.clientY - dy) / zoom;
        onChange({ ...doc, positions: { ...positions, [id]: { x, y } } });
      } else if (panRef.current) {
        setPan({ x: panRef.current.x + (e.clientX - panRef.current.px), y: panRef.current.y + (e.clientY - panRef.current.py) });
      }
    },
    [doc, onChange, positions, zoom],
  );

  return (
    <div className="relative h-[calc(100vh-16rem)] overflow-hidden rounded-2xl border bg-[radial-gradient(circle_at_1px_1px,hsl(var(--border))_1px,transparent_0)] [background-size:20px_20px]">
      <div className="absolute right-3 top-3 z-20 flex gap-1 rounded-xl border bg-card/90 p-1 backdrop-blur">
        <Button variant="ghost" size="sm" onClick={organize}>
          <Wand2 className="mr-1 size-3.5" /> Organizar
        </Button>
        <Button variant="ghost" size="icon" onClick={() => setZoom((z) => Math.min(1.6, z + 0.1))}>
          <ZoomIn className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => setZoom((z) => Math.max(0.3, z - 0.1))}>
          <ZoomOut className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={fit}>
          <Maximize2 className="size-4" />
        </Button>
      </div>

      <div
        className="size-full cursor-grab active:cursor-grabbing"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === "svg")
            panRef.current = { x: pan.x, y: pan.y, px: e.clientX, py: e.clientY };
        }}
        onMouseMove={onMouseMove}
        onMouseUp={() => {
          dragRef.current = null;
          panRef.current = null;
        }}
        onMouseLeave={() => {
          dragRef.current = null;
          panRef.current = null;
        }}
      >
        <div style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0", width: bounds.w, height: bounds.h, position: "relative" }}>
          <svg width={bounds.w} height={bounds.h} className="absolute inset-0">
            <defs>
              {(["default", "yes", "maybe", "no"] as const).map((t) => (
                <marker key={t} id={`arrow-${t}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 z" fill={toneColor(t)} />
                </marker>
              ))}
            </defs>
            {edges.map((edge, i) => {
              const a = positions[edge.from];
              const b = positions[edge.to];
              if (!a || !b) return null;
              const x1 = a.x + NODE_W;
              const y1 = a.y + NODE_H / 2;
              const x2 = b.x;
              const y2 = b.y + NODE_H / 2;
              const mid = (x1 + x2) / 2;
              return (
                <g key={i}>
                  <path
                    d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
                    fill="none"
                    stroke={toneColor(edge.tone)}
                    strokeWidth={2}
                    markerEnd={`url(#arrow-${edge.tone})`}
                  />
                  {edge.label && (
                    <text x={mid} y={(y1 + y2) / 2 - 6} textAnchor="middle" fontSize="11" fill={toneColor(edge.tone)} fontWeight="600">
                      {edge.label.slice(0, 24)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {flat.map(({ block, step }, i) => {
            const pos = positions[block.id];
            if (!pos) return null;
            const Icon = BLOCK_ICONS[block.kind];
            return (
              <div
                key={block.id}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  dragRef.current = { id: block.id, dx: e.clientX - pos.x * zoom, dy: e.clientY - pos.y * zoom };
                  onSelect(block.id);
                }}
                style={{ left: pos.x, top: pos.y, width: NODE_W, height: NODE_H, position: "absolute" }}
                className={cn(
                  "cursor-move select-none rounded-xl border bg-card p-3 shadow-sm transition",
                  selectedId === block.id ? "border-primary ring-2 ring-primary/25" : "hover:border-primary/40",
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-md bg-primary/10 text-primary">
                    <Icon className="size-3.5" />
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {i + 1}. {BLOCK_LABELS[block.kind]}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm font-medium leading-tight">{blockTitle(block)}</p>
                <p className="truncate text-[10px] text-muted-foreground">
                  {step.name}
                  {block.kind === "question" && ` · ${QUESTION_TYPES.find((t) => t.value === (block as any).type)?.label}`}
                  {block.kind === "calendar" && " · calendário será exibido"}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Minimapa */}
      <div className="absolute bottom-3 right-3 z-20 h-28 w-44 overflow-hidden rounded-lg border bg-card/95 p-1 backdrop-blur">
        <svg viewBox={`0 0 ${bounds.w} ${bounds.h}`} className="size-full">
          {edges.map((e, i) => {
            const a = positions[e.from];
            const b = positions[e.to];
            if (!a || !b) return null;
            return <line key={i} x1={a.x + NODE_W} y1={a.y + NODE_H / 2} x2={b.x} y2={b.y + NODE_H / 2} stroke={toneColor(e.tone)} strokeWidth={4} />;
          })}
          {flat.map(({ block }) => {
            const p = positions[block.id];
            if (!p) return null;
            return (
              <rect
                key={block.id}
                x={p.x}
                y={p.y}
                width={NODE_W}
                height={NODE_H}
                rx={12}
                fill={selectedId === block.id ? "#2563eb" : "#cbd5e1"}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export type { FlowBlock };
