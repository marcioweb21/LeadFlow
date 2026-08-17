import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const Route = createFileRoute("/_authenticated/receita-em-risco")({
  head: () => ({
    meta: [
      { title: "Receita em Risco — LeadFlow" },
      { name: "description", content: "Acompanhamento de receita em risco da carteira." },
      { property: "og:title", content: "Receita em Risco — LeadFlow" },
      { property: "og:description", content: "Acompanhamento de receita em risco da carteira." },
    ],
  }),
  component: () => <ModulePlaceholder title="Receita em Risco" subtitle="Contas em atenção" />,
});
