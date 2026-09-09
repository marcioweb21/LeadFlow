import { useEffect, useState } from "react";
import { Check, ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMoney, prettyUrl, withProtocol, type FieldConfig, type FieldType, type FieldValue } from "@/lib/client-fields";
import { cn } from "@/lib/utils";

type Props = {
  type: FieldType;
  value: FieldValue;
  config: FieldConfig;
  people?: { id: string; name: string }[];
  onSave: (value: FieldValue) => void;
  compact?: boolean;
};

function options(config: FieldConfig): string[] {
  const raw = config["options"];
  return Array.isArray(raw) ? raw.map(String) : [];
}

/** Célula editável de campo personalizado (tabela e painel da tarefa). */
export function FieldCell({ type, value, config, people = [], onSave, compact = false }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string>(value === null || value === undefined ? "" : String(value));

  useEffect(() => {
    setDraft(value === null || value === undefined ? "" : String(value));
  }, [value]);

  const commit = (raw: string) => {
    setEditing(false);
    const trimmed = raw.trim();
    if (trimmed === String(value ?? "")) return;
    if (trimmed === "") return onSave(null);
    if (type === "number" || type === "money" || type === "progress" || type === "rating") {
      const n = Number(trimmed.replace(/\./g, "").replace(",", "."));
      return onSave(Number.isFinite(n) ? n : null);
    }
    onSave(trimmed);
  };

  const shell = cn("w-full rounded-md px-2 py-1 text-left text-sm hover:bg-muted/60", compact && "py-0.5");

  if (type === "checkbox") {
    return <Checkbox checked={Boolean(value)} onCheckedChange={(v) => onSave(Boolean(v))} />;
  }

  if (type === "select" || type === "multi_select") {
    const opts = options(config);
    if (type === "select") {
      return (
        <Select value={value ? String(value) : "__none"} onValueChange={(v) => onSave(v === "__none" ? null : v)}>
          <SelectTrigger className="h-8 w-full min-w-32 border-none bg-muted/50">
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">—</SelectItem>
            {opts.map((o) => (
              <SelectItem key={o} value={o}>
                {o}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }
    const selected = Array.isArray(value) ? (value as string[]) : [];
    return (
      <div className="flex flex-wrap gap-1">
        {opts.map((o) => {
          const on = selected.includes(o);
          return (
            <button
              key={o}
              onClick={() => onSave(on ? selected.filter((s) => s !== o) : [...selected, o])}
              className={cn(
                "rounded-full border px-2 py-0.5 text-[11px] transition",
                on ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/60",
              )}
            >
              {on && <Check className="mr-1 inline h-3 w-3" />}
              {o}
            </button>
          );
        })}
        {opts.length === 0 && <span className="text-xs text-muted-foreground">Sem opções</span>}
      </div>
    );
  }

  if (type === "people") {
    return (
      <Select value={value ? String(value) : "__none"} onValueChange={(v) => onSave(v === "__none" ? null : v)}>
        <SelectTrigger className="h-8 w-full min-w-32 border-none bg-muted/50">
          <SelectValue placeholder="—" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none">—</SelectItem>
          {people.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (type === "date") {
    return (
      <Input
        type="date"
        className="h-8 border-none bg-transparent px-2 hover:bg-muted/60"
        value={value ? String(value).slice(0, 10) : ""}
        onChange={(e) => onSave(e.target.value || null)}
      />
    );
  }

  if (type === "rating") {
    const n = Number(value) || 0;
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button key={star} onClick={() => onSave(star === n ? null : star)} className="text-sm leading-none">
            <span className={star <= n ? "text-amber-500" : "text-muted-foreground/40"}>★</span>
          </button>
        ))}
      </div>
    );
  }

  if (editing) {
    return (
      <Input
        autoFocus
        className="h-8"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commit(draft)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit(draft);
          if (e.key === "Escape") setEditing(false);
        }}
      />
    );
  }

  const empty = value === null || value === undefined || value === "";

  if ((type === "url" || type === "file") && !empty) {
    return (
      <span className="flex items-center gap-1">
        <a
          href={withProtocol(value)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          title={String(value)}
        >
          {prettyUrl(value)} <ExternalLink className="h-3 w-3" />
        </a>
        <button className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setEditing(true)}>
          editar
        </button>
      </span>
    );
  }

  if (type === "progress" && !empty) {
    const pct = Math.max(0, Math.min(100, Number(value) || 0));
    return (
      <button className={shell} onClick={() => setEditing(true)}>
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </span>
          <span className="text-xs tabular-nums text-muted-foreground">{pct}%</span>
        </span>
      </button>
    );
  }

  const display = empty
    ? "—"
    : type === "money"
      ? formatMoney(value, (config["currency"] as string) ?? "BRL")
      : type === "long_text"
        ? String(value).slice(0, 60)
        : String(value);

  return (
    <button className={cn(shell, empty && "text-muted-foreground")} onClick={() => setEditing(true)}>
      {type === "money" && !empty ? <Badge variant="secondary" className="font-medium">{display}</Badge> : display}
    </button>
  );
}
