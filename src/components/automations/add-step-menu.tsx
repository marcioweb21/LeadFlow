import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { MENU_CATEGORIES, definitionsByCategory, type StepType } from "./step-catalog";

interface AddStepMenuProps {
  onAdd: (type: StepType) => void;
  /** desabilita o menu enquanto a criação está em voo (proteção contra duplo clique) */
  pending?: boolean;
  className?: string;
}

export function AddStepMenu({ onAdd, pending, className }: AddStepMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={cn("gap-2 border-dashed", className)} disabled={!!pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Adicionar etapa
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" className="max-h-[70vh] w-80 overflow-y-auto">
        {MENU_CATEGORIES.map((category, index) => (
          <div key={category}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
              {category}
            </DropdownMenuLabel>
            {definitionsByCategory(category).map((def) => (
              <DropdownMenuItem
                key={def.type}
                className="items-start gap-3 py-2"
                disabled={!!pending}
                onSelect={() => onAdd(def.type)}
              >
                <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md", def.tone)}>
                  <def.icon className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{def.label}</span>
                  <span className="block text-xs text-muted-foreground">{def.description}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
