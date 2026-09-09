import { useState } from "react";
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Asterisk,
  Copy,
  GripVertical,
  ListChecks,
  MessageSquare,
  MoreVertical,
  Plus,
  Star,
  Trash2,
  Type,
  GitBranch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { htmlToText } from "@/lib/rich-text";
import { hasChoices, hasLogic, hasScore, typeLabel, type BuilderQuestion } from "@/components/quiz/builder-types";

function iconFor(q: BuilderQuestion) {
  if (q.type === "content") return AlignLeft;
  if (hasChoices(q)) return ListChecks;
  if (q.type === "textarea") return MessageSquare;
  return Type;
}

export type StructurePanelProps = {
  questions: BuilderQuestion[];
  selected: number;
  onSelect: (index: number) => void;
  onMove: (index: number, dir: -1 | 1) => void;
  onReorder: (from: number, to: number) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  onAdd: (type: string) => void;
};

/** Coluna esquerda: visão geral e reordenação de todas as perguntas e blocos. */
export function StructurePanel({
  questions,
  selected,
  onSelect,
  onMove,
  onReorder,
  onDuplicate,
  onDelete,
  onAdd,
}: StructurePanelProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-1 pb-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estrutura</p>
        <p className="mt-1 text-xs text-muted-foreground">Arraste para reordenar as perguntas e blocos.</p>
      </div>

      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
        {questions.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            Nenhuma pergunta ainda. Adicione a primeira abaixo.
          </div>
        )}

        {questions.map((q, index) => {
          const Icon = iconFor(q);
          const title = htmlToText((q.config?.["labelHtml"] as string) ?? "") || q.label || "Sem título";
          return (
            <div
              key={index}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIndex(index);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== index) onReorder(dragIndex, index);
                setDragIndex(null);
                setOverIndex(null);
              }}
              onClick={() => onSelect(index)}
              className={cn(
                "group flex cursor-pointer items-center gap-2 rounded-xl border bg-card px-2 py-2 transition-colors",
                selected === index ? "border-primary/60 bg-primary/5" : "border-border hover:border-primary/30",
                overIndex === index && dragIndex !== null && dragIndex !== index && "border-primary",
                dragIndex === index && "opacity-50",
              )}
            >
              <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground/60" />
              <span
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-lg",
                  selected === index ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="w-5 shrink-0 text-[11px] font-semibold tabular-nums text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{title}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{typeLabel(q.type)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-0.5">
                {q.required && <Asterisk className="h-3 w-3 text-primary" aria-label="Obrigatória" />}
                {hasLogic(q) && <GitBranch className="h-3 w-3 text-amber-500" aria-label="Possui lógica" />}
                {hasScore(q) && <Star className="h-3 w-3 text-amber-500" aria-label="Possui pontuação" />}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                  <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onClick={() => onSelect(index)}>Editar</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onDuplicate(index)}>
                    <Copy className="mr-2 h-3.5 w-3.5" /> Duplicar
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={index === 0} onClick={() => onMove(index, -1)}>
                    <ArrowUp className="mr-2 h-3.5 w-3.5" /> Mover para cima
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={index === questions.length - 1} onClick={() => onMove(index, 1)}>
                    <ArrowDown className="mr-2 h-3.5 w-3.5" /> Mover para baixo
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDelete(index)}>
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Excluir
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        })}
      </div>

      <div className="mt-3 space-y-2 border-t border-border pt-3">
        <Button variant="outline" className="w-full justify-start" onClick={() => onAdd("single")}>
          <Plus className="mr-1.5 h-4 w-4" /> Adicionar pergunta
        </Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => onAdd("content")}>
          <Plus className="mr-1.5 h-4 w-4" /> Adicionar bloco de texto
        </Button>
        <p className="px-1 text-[11px] text-muted-foreground">{questions.length} itens no total</p>
      </div>
    </div>
  );
}
