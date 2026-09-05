import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, formatDateTime } from "@/components/ui-bits";
import { listSosAlerts, updateSosAlert } from "@/lib/management.functions";
import { runIntelligenceScan } from "@/lib/intelligence.functions";
import { formatCurrency } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/sos")({
  head: () => ({
    meta: [
      { title: "SOS — LeadFlow" },
      {
        name: "description",
        content: "Central de alertas críticos: cobranças vencidas, contratos em risco e ações recomendadas.",
      },
      { property: "og:title", content: "SOS — Alertas críticos" },
      { property: "og:description", content: "Cobranças vencidas, contratos em risco e ações recomendadas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SosPage,
});

const SEVERITY: Record<string, { label: string; className: string }> = {
  critical: { label: "Crítico", className: "bg-destructive/10 text-destructive" },
  high: { label: "Alto", className: "bg-amber-500/10 text-amber-600" },
  medium: { label: "Médio", className: "bg-primary/10 text-primary" },
  low: { label: "Baixo", className: "bg-muted text-muted-foreground" },
};

function SosPage() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState("todas");
  const list = useServerFn(listSosAlerts);
  const refresh = useServerFn(runIntelligenceScan);
  const update = useServerFn(updateSosAlert);
  const { data, isLoading } = useQuery({ queryKey: ["sos-alerts"], queryFn: () => list() });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["sos-alerts"] });
  const onError = (e: Error) => toast.error(e.message);

  const scan = useMutation({
    mutationFn: () => refresh(),
    onSuccess: (r) => {
      toast.success(
        r.created > 0
          ? `${r.created} alerta(s) criado(s)`
          : r.autoResolved > 0
            ? `${r.autoResolved} alerta(s) resolvido(s) automaticamente`
            : "Nenhum risco novo encontrado",
      );
      invalidate();
    },
    onError,
  });

  const resolve = useMutation({
    mutationFn: (id: string) => update({ data: { id, status: "resolved" as const } }),
    onSuccess: () => {
      toast.success("Alerta resolvido");
      invalidate();
    },
    onError,
  });

  const all = (data ?? []).filter((a) => a.status !== "resolved" && a.status !== "ignored");
  const categories = Array.from(new Set(all.map((a) => (a as any).category ?? "gestao")));
  const open = category === "todas" ? all : all.filter((a) => ((a as any).category ?? "gestao") === category);

  return (
    <AppShell
      title="SOS"
      subtitle="Alertas críticos gerados a partir dos dados reais da operação."
      actions={
        <Button size="sm" variant="outline" className="gap-2" disabled={scan.isPending} onClick={() => scan.mutate()}>
          <RefreshCw className={cn("h-4 w-4", scan.isPending && "animate-spin")} /> Recalcular
        </Button>
      }
    >
      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : open.length === 0 ? (
        <EmptyState
          title="Nenhum alerta em aberto"
          description="Use Recalcular para varrer cobranças vencidas e contratos próximos do vencimento."
        />
      ) : (
        <>
        <div className="mb-4 flex flex-wrap gap-2">
          {["todas", ...categories].map((c) => (
            <Button key={c} size="sm" variant={category === c ? "default" : "outline"} onClick={() => setCategory(c)}>
              {c}
            </Button>
          ))}
        </div>
        <ul className="space-y-3">
          {open.map((a) => {
            const meta = SEVERITY[a.severity] ?? SEVERITY['low']!;
            return (
              <li key={a.id} className="card-soft flex flex-wrap items-start gap-4 p-5">
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", meta.className)}>
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{a.title}</p>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", meta.className)}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>
                  {a.recommended_action && (
                    <p className="mt-1 text-xs text-muted-foreground">Ação sugerida: {a.recommended_action}</p>
                  )}
                  {(a as any).reason && (
                    <p className="mt-1 text-xs text-muted-foreground">Motivo: {(a as any).reason}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {(a as any).category ?? "gestao"}
                    {(a as any).impact_value != null && ` · impacto ${formatCurrency(Number((a as any).impact_value))}`}
                    {` · ${formatDateTime(a.created_at)}`}
                  </p>
                </div>
                <Button size="sm" variant="outline" disabled={resolve.isPending} onClick={() => resolve.mutate(a.id)}>
                  Resolver
                </Button>
              </li>
            );
          })}
        </ul>
        </>
      )}
    </AppShell>
  );
}
