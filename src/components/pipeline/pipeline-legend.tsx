import { OwnerAvatar, STATUS_LEGEND, toneClasses } from "@/components/pipeline/pipeline-bits";
import { cn } from "@/lib/utils";

export function PipelineLegend({ owners }: { owners: { id: string; name: string }[] }) {
  const visible = owners.slice(0, 3);
  const rest = owners.length - visible.length;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium">Legenda de status:</span>
        {STATUS_LEGEND.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", toneClasses(s.tone).dot)} />
            {s.label}
          </span>
        ))}
      </div>

      {owners.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium">Legenda de responsáveis:</span>
          {visible.map((o) => (
            <span key={o.id} className="inline-flex items-center gap-1.5">
              <OwnerAvatar name={o.name} className="h-5 w-5" />
              {o.name}
            </span>
          ))}
          {rest > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">
                +{rest}
              </span>
              Outros
            </span>
          )}
        </div>
      )}
    </div>
  );
}
