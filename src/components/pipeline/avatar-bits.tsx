import { cn } from "@/lib/utils";

const PALETTE = [
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-violet-100 text-violet-700",
  "bg-rose-100 text-rose-700",
  "bg-teal-100 text-teal-700",
  "bg-indigo-100 text-indigo-700",
];

export function personColor(id: string | null | undefined) {
  if (!id) return "bg-muted text-muted-foreground";
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 997;
  return PALETTE[hash % PALETTE.length] ?? PALETTE[0];
}

export function initials(name: string | null | undefined) {
  const parts = (name ?? "?").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0] ?? "?";
  const last = parts[parts.length - 1] ?? first;
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  return ((first[0] ?? "") + (last[0] ?? "")).toUpperCase();
}

export function PersonAvatar({
  id,
  name,
  className,
}: {
  id: string | null | undefined;
  name: string | null | undefined;
  className?: string;
}) {
  return (
    <span
      title={name ?? undefined}
      className={cn(
        "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
        personColor(id),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Badge de status/classificação do lead com fundo suave. */
export function StatusBadge({ classification }: { classification: string | null | undefined }) {
  const label = classification?.trim();
  if (!label) return <span className="text-[11px] text-muted-foreground">Sem score</span>;
  const l = label.toLowerCase();
  const tone = l.includes("desqualif") || l.includes("frio")
    ? "text-rose-600"
    : l.includes("nurture")
      ? "text-sky-600"
      : l.includes("quente") || l.includes("altamente")
        ? "text-emerald-600"
        : "text-amber-600";
  const dot = tone.replace("text-", "bg-").replace("600", "500");
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-medium", tone)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />
      {label}
    </span>
  );
}
