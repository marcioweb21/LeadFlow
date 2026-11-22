import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { ServiceDetail } from "@/components/flowclean/service-detail";

export const Route = createFileRoute("/_authenticated/flowclean/app/servico/$serviceId")({
  head: () => ({ meta: [{ title: "FlowClean — Atendimento" }] }),
  component: CleanerServicePage,
});

/** Atendimento na visão do higienizador (o servidor só devolve serviços atribuídos a ele). */
function CleanerServicePage() {
  const { serviceId } = Route.useParams();
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-700 px-3 py-3 text-white shadow-sm">
        <Link
          to="/flowclean/app"
          className="rounded-full p-2 hover:bg-white/15"
          aria-label="Voltar"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <p className="font-semibold">Atendimento</p>
      </header>
      <div className="px-3 py-4 sm:px-6">
        <ServiceDetail serviceId={serviceId} />
      </div>
    </div>
  );
}
