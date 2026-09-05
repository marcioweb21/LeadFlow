import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getMyAccess } from "@/lib/access.functions";
import type { ModuleKey } from "@/lib/access-control";

export const myAccessQuery = {
  queryKey: ["my-access"],
  queryFn: () => getMyAccess(),
};

/** Esconde uma área quando o papel do usuário não tem acesso ao módulo. */
export function AccessGuard({ module, children }: { module: ModuleKey; children: ReactNode }) {
  const { data, isLoading } = useQuery(myAccessQuery);

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando…</div>;
  }

  const allowed = Boolean(data?.full || data?.modules?.includes(module));
  if (allowed) return <>{children}</>;

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Lock className="h-5 w-5" />
      </span>
      <h2 className="text-lg font-semibold">Área restrita</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        Seu perfil não tem acesso a esta área. Fale com um administrador se precisar dessa permissão.
      </p>
      <Button asChild variant="outline">
        <Link to="/inicio">Voltar ao início</Link>
      </Button>
    </div>
  );
}
