import { useMemo, useState } from "react";
import { Check, Search, UserPlus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { PersonAvatar } from "@/components/pipeline/avatar-bits";
import { cn } from "@/lib/utils";

export type Member = { id: string; full_name: string | null; email: string | null };

/** Seletor de responsável do lead (clicável direto no card). */
export function OwnerPicker({
  members,
  ownerId,
  onSelect,
}: {
  members: Member[];
  ownerId: string | null | undefined;
  onSelect: (id: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const owner = members.find((m) => m.id === ownerId) ?? null;

  const list = useMemo(() => {
    const t = term.trim().toLowerCase();
    if (!t) return members;
    return members.filter((m) => `${m.full_name ?? ""} ${m.email ?? ""}`.toLowerCase().includes(t));
  }, [members, term]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "mt-1 flex w-full items-center gap-2 rounded-md px-1 py-0.5 -mx-1 text-left transition-colors hover:bg-muted",
            !owner && "border border-dashed border-border px-2 py-1",
          )}
        >
          {owner ? (
            <>
              <PersonAvatar id={owner.id} name={owner.full_name ?? owner.email} />
              <span className="truncate text-[12px] font-medium">{owner.full_name ?? owner.email}</span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <UserPlus className="h-3.5 w-3.5" /> Definir responsável
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-border px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Responsável pelo lead</p>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Buscar usuário..."
              className="h-8 pl-8 text-[12px]"
            />
          </div>
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {list.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onSelect(m.id);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] hover:bg-muted"
            >
              <PersonAvatar id={m.id} name={m.full_name ?? m.email} />
              <span className="truncate">{m.full_name ?? m.email}</span>
              {m.id === ownerId && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
            </button>
          ))}
          {list.length === 0 && <p className="px-2 py-3 text-center text-[12px] text-muted-foreground">Nenhum usuário</p>}
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setOpen(false);
            }}
            className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-[12px] text-muted-foreground hover:bg-muted"
          >
            Remover responsável
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
