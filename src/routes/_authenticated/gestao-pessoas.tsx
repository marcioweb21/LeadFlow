import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const Route = createFileRoute("/_authenticated/gestao-pessoas")({
  head: () => ({
    meta: [
      { title: "Gestão de Pessoas — LeadFlow" },
      { name: "description", content: "Gestão do time e performance de pessoas." },
      { property: "og:title", content: "Gestão de Pessoas — LeadFlow" },
      { property: "og:description", content: "Gestão do time e performance de pessoas." },
    ],
  }),
  component: () => <ModulePlaceholder title="Gestão de Pessoas" subtitle="Time e performance" />,
});
