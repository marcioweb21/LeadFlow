import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { FcShell } from "@/components/flowclean/shell";
import { ServiceDetail } from "@/components/flowclean/service-detail";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/flowclean/servicos/$serviceId")({
  component: ServiceDetailPage,
});

function ServiceDetailPage() {
  const { serviceId } = Route.useParams();
  const navigate = useNavigate();
  return (
    <FcShell title="Detalhes do serviço">
      <div className="mx-auto mb-3 max-w-5xl">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/flowclean/servicos">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Serviços
          </Link>
        </Button>
      </div>
      <ServiceDetail
        serviceId={serviceId}
        onDeleted={() => void navigate({ to: "/flowclean/servicos" })}
      />
    </FcShell>
  );
}
