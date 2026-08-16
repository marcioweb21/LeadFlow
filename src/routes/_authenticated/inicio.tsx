import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => ({
    meta: [
      { title: "Início — LeadFlow" },
      { name: "description", content: "Página inicial da operação comercial no LeadFlow." },
      { property: "og:title", content: "Início — LeadFlow" },
      { property: "og:description", content: "Página inicial da operação comercial no LeadFlow." },
    ],
  }),
  component: () => <ModulePlaceholder title="Início" subtitle="Visão geral da operação" />,
});
