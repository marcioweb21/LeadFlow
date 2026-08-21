import { Filter, MoreHorizontal, Search, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type PipelineFilters = {
  search: string;
  ownerId: string;
  stageId: string;
  onlyOverdue: boolean;
};

export function PipelineToolbar({
  filters,
  onChange,
  owners,
  stages,
}: {
  filters: PipelineFilters;
  onChange: (patch: Partial<PipelineFilters>) => void;
  owners: { id: string; name: string }[];
  stages: { id: string; name: string }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[12rem] flex-1 md:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value })}
          placeholder="Buscar lead..."
          className="h-9 rounded-full pl-9"
          aria-label="Buscar lead"
        />
      </div>

      <Select value={filters.ownerId} onValueChange={(v) => onChange({ ownerId: v })}>
        <SelectTrigger className="h-9 w-[10.5rem] rounded-full" aria-label="Filtrar por responsável">
          <SelectValue placeholder="Responsável" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Responsável: todos</SelectItem>
          {owners.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={filters.stageId} onValueChange={(v) => onChange({ stageId: v })}>
        <SelectTrigger className="h-9 w-[11rem] rounded-full" aria-label="Filtrar por etapa">
          <SelectValue placeholder="Todas as etapas" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas as etapas</SelectItem>
          {stages.map((s) => (
            <SelectItem key={s.id} value={s.id}>
              {s.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button
        type="button"
        variant={filters.onlyOverdue ? "default" : "outline"}
        size="sm"
        className="h-9 rounded-full"
        onClick={() => onChange({ onlyOverdue: !filters.onlyOverdue })}
      >
        <Filter className="mr-1.5 h-3.5 w-3.5" />
        Mais filtros
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Mais ações"
        >
          <MoreHorizontal className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel className="text-xs">Ações</DropdownMenuLabel>
          <DropdownMenuItem
            onSelect={() => onChange({ search: "", ownerId: "all", stageId: "all", onlyOverdue: false })}
          >
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            Limpar filtros
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
