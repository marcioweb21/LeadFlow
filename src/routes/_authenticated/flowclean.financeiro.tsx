import { createFileRoute, Link } from "@tanstack/react-router";
import { Construction, Wallet } from "lucide-react";
import { FcShell } from "@/components/flowclean/shell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/flowclean/financeiro")({
  component: FinancePage,
});

/** Estrutura reservada para o financeiro do FlowClean (próxima fase). */
function FinancePage() {
  return (
    <FcShell title="Financeiro" subtitle="Em preparação" allow={["admin"]}>
      <div className="card-soft mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Construction className="h-6 w-6" />
        </span>
        <h2 className="text-lg font-semibold">Financeiro do FlowClean</h2>
        <p className="text-sm text-muted-foreground">
          Recebimentos, despesas e comissões dos higienizadores chegam numa próxima fase. Os valores
          combinados em cada serviço já ficam registrados e serão usados aqui.
        </p>
        <Button asChild variant="outline" className="mt-2">
          <Link to="/flowclean/servicos" search={{ status: "finished" }}>
            <Wallet className="mr-1.5 h-4 w-4" /> Ver serviços finalizados
          </Link>
        </Button>
      </div>
    </FcShell>
  );
}
