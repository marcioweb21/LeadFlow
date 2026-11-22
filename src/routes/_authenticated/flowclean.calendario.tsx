import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { FcShell } from "@/components/flowclean/shell";
import { ServicesExplorer } from "@/components/flowclean/services-explorer";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/flowclean/calendario")({
  component: CalendarPage,
});

function CalendarPage() {
  return (
    <FcShell
      title="Calendário"
      subtitle="Agenda mensal da equipe"
      actions={
        <Button asChild size="sm">
          <Link to="/flowclean/servicos/novo">
            <Plus className="mr-1.5 h-4 w-4" /> Novo serviço
          </Link>
        </Button>
      }
    >
      <ServicesExplorer initialView="calendar" lockView />
    </FcShell>
  );
}
