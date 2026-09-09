import { cn } from "@/lib/utils";

/** Etiqueta verde de acesso oficial Veazzy — visualmente distinta de conta de teste. */
export function VeazzyBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400",
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Cliente Veazzy
    </span>
  );
}

/** Etiqueta neutra do tipo do workspace. */
export function WorkspaceTypeBadge({ type, className }: { type: string | null | undefined; className?: string }) {
  const business = type === "business";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
        business ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      {business ? "Business" : "Agency"}
    </span>
  );
}
