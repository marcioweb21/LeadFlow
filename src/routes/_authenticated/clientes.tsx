import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes — LeadFlow" },
      { name: "description", content: "Gestão de clientes da agência no LeadFlow." },
      { property: "og:title", content: "Clientes — LeadFlow" },
      { property: "og:description", content: "Gestão de clientes da agência no LeadFlow." },
    ],
  }),
  component: () => <ModulePlaceholder title="Clientes" subtitle="Carteira de clientes" />,
});
