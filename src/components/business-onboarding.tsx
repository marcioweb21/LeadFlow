import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Building2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { completeBusinessOnboarding } from "@/lib/business.functions";
import { SEGMENTS, pipelineTemplateFor } from "@/lib/workspace-type";
import { cn } from "@/lib/utils";

/**
 * Primeiro acesso da experiência Business. O segmento apenas sugere a
 * configuração inicial — nenhum recurso é limitado por essa escolha.
 */
export function BusinessOnboarding({ onDone }: { onDone: () => void }) {
  const [segment, setSegment] = useState<string>("servicos");
  const run = useServerFn(completeBusinessOnboarding);

  const mutation = useMutation({
    mutationFn: (applyTemplate: boolean) => run({ data: { segment, applyTemplate } }),
    onSuccess: () => {
      toast.success("Tudo pronto. Você pode ajustar qualquer configuração depois.");
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stages = pipelineTemplateFor(segment);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="card-soft w-full max-w-2xl p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold">Vamos configurar seu negócio</h1>
            <p className="text-sm text-muted-foreground">Leva menos de um minuto e pode ser alterado depois.</p>
          </div>
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Qual é o segmento da sua empresa?</Label>
            <div className="flex flex-wrap gap-2">
              {SEGMENTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSegment(s.key)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm transition-colors",
                    segment === s.key
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:bg-muted",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Modelo de pipeline sugerido
            </p>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {stages.map((stage, index) => (
                <span key={stage} className="flex items-center gap-2">
                  <span className="rounded-md border bg-background px-2 py-1">{stage}</span>
                  {index < stages.length - 1 && <span className="text-muted-foreground">→</span>}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="flex-1" disabled={mutation.isPending} onClick={() => mutation.mutate(true)}>
              {mutation.isPending ? "Configurando…" : "Usar este modelo"}
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(false)}
            >
              Começar do zero
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
