import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const Route = createFileRoute("/_authenticated/sos")({
  head: () => ({
    meta: [
      { title: "SOS — LeadFlow" },
      { name: "description", content: "Alertas críticos da operação da agência." },
      { property: "og:title", content: "SOS — LeadFlow" },
      { property: "og:description", content: "Alertas críticos da operação da agência." },
    ],
  }),
  component: () => <ModulePlaceholder title="SOS" subtitle="Alertas críticos" />,
});
