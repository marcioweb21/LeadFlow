import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { z } from "zod";
import { FcShell } from "@/components/flowclean/shell";
import { ServicesExplorer } from "@/components/flowclean/services-explorer";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/flowclean/servicos/")({
  validateSearch: (search) =>
    z
      .object({
        cleanerId: z.string().uuid().optional(),
        status: z
          .enum(["not_started", "in_progress", "postponed", "finished", "overdue"])
          .optional(),
        view: z.enum(["list", "calendar"]).optional(),
      })
      .parse(search),
  component: ServicesPage,
});

function ServicesPage() {
  const search = Route.useSearch();
  return (
    <FcShell
      title="Serviços agendados"
      subtitle="Atendimentos, status e execução"
      actions={
        <Button asChild size="sm">
          <Link to="/flowclean/servicos/novo">
            <Plus className="mr-1.5 h-4 w-4" /> Novo serviço
          </Link>
        </Button>
      }
    >
      <ServicesExplorer
        key={`${search.cleanerId ?? ""}-${search.status ?? ""}-${search.view ?? ""}`}
        initialView={search.view ?? "list"}
        initialCleanerId={search.cleanerId}
        initialStatus={search.status}
      />
    </FcShell>
  );
}
