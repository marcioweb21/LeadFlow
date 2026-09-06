import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { acceptInvitation, getInvitation } from "@/lib/workspace.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/convite/$token")({
  head: () => ({
    meta: [
      { title: "Convite para workspace — Lead Flow" },
      { name: "description", content: "Aceite o convite e entre no workspace da sua equipe no Lead Flow." },
      { property: "og:title", content: "Convite para workspace — Lead Flow" },
      { property: "og:description", content: "Aceite o convite e comece a trabalhar com sua equipe no Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: InvitePage,
});

function InvitePage() {
  const { token } = useParams({ from: "/_authenticated/convite/$token" });
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["invitation", token],
    queryFn: () => getInvitation({ data: { token } }),
    retry: false,
  });

  const accept = useMutation({
    mutationFn: () => acceptInvitation({ data: { token } }),
    onSuccess: async () => {
      queryClient.clear();
      toast.success("Bem-vindo ao workspace!");
      await navigate({ to: "/dashboard", replace: true });
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? err.message : "Não foi possível aceitar o convite"),
  });

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md space-y-4 rounded-xl border p-6 text-center">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando convite…</p>
        ) : error || !data ? (
          <>
            <h1 className="text-lg font-semibold">Convite indisponível</h1>
            <p className="text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Este convite não existe mais."}
            </p>
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold">Convite para {data.workspaceName}</h1>
            <p className="text-sm text-muted-foreground">
              Enviado para {data.email}. Ao aceitar, sua conta passa a fazer parte desse workspace.
            </p>

            {data.alreadyInWorkspace ? (
              <p className="text-sm text-destructive">
                Sua conta já pertence a um workspace. Cada pessoa pode participar de apenas um.
              </p>
            ) : data.status !== "pending" ? (
              <p className="text-sm text-destructive">Este convite já foi utilizado ou revogado.</p>
            ) : data.expired ? (
              <p className="text-sm text-destructive">Este convite expirou. Peça um novo à sua equipe.</p>
            ) : (
              <Button className="w-full" onClick={() => accept.mutate()} disabled={accept.isPending}>
                {accept.isPending ? "Entrando…" : "Aceitar convite"}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
