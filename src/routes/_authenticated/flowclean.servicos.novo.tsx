import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { FcShell } from "@/components/flowclean/shell";
import { ServiceForm } from "@/components/flowclean/service-form";

export const Route = createFileRoute("/_authenticated/flowclean/servicos/novo")({
  validateSearch: (search) => z.object({ customerId: z.string().uuid().optional() }).parse(search),
  component: NewServicePage,
});

function NewServicePage() {
  const navigate = useNavigate();
  const { customerId } = Route.useSearch();
  return (
    <FcShell title="Novo serviço" subtitle="O checklist padrão é gerado automaticamente">
      <ServiceForm
        defaultCustomerId={customerId}
        onDone={(id) =>
          void navigate({ to: "/flowclean/servicos/$serviceId", params: { serviceId: id } })
        }
        onCancel={() => void navigate({ to: "/flowclean/servicos" })}
      />
    </FcShell>
  );
}
