import { cn } from "@/lib/utils";

/** Marca do FlowClean: gota com casa, em traço branco sobre fundo turquesa. */
export function FlowCleanMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm ring-1 ring-white/20",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        className="h-[62%] w-[62%]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M16 3.5c4.8 5.6 9.5 10.6 9.5 15.6a9.5 9.5 0 0 1-19 0c0-5 4.7-10 9.5-15.6Z" />
        <path d="M11.5 20.5v-3.2L16 14l4.5 3.3v3.2a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1Z" />
      </svg>
    </span>
  );
}

export function FlowCleanWordmark({
  subtitle,
  light,
}: {
  subtitle?: string | undefined;
  light?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <FlowCleanMark className="h-9 w-9" />
      <div className="min-w-0 leading-tight">
        <p
          className={cn(
            "text-[15px] font-bold tracking-tight",
            light ? "text-white" : "text-foreground",
          )}
        >
          FlowClean
        </p>
        {subtitle && (
          <p className={cn("truncate text-xs", light ? "text-white/80" : "text-muted-foreground")}>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
