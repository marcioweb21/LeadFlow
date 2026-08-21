import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { AgendaView } from "@/components/agenda/agenda-view";

export const Route = createFileRoute("/_authenticated/agenda")({
  head: () => ({
    meta: [
      { title: "Agenda Comercial | LeadFlow" },
      { name: "description", content: "Visualize suas reuniões, acompanhe seus leads e organize sua operação comercial." },
    ],
  }),
  component: AgendaPage,
});

function AgendaPage() {
  return (
    <AppShell 
      title="Agenda comercial" 
      subtitle="Visualize suas reuniões, acompanhe seus leads e organize sua operação comercial."
    >
      <AgendaView />
    </AppShell>
  );
}
