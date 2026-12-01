import { useEffect } from "react";
import { createFileRoute, Link, Navigate, Outlet, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarCheck, ClipboardCheck, Loader2, Lock, Users } from "lucide-react";
import { activateFc } from "@/lib/flowclean.functions";
import { fcSessionQuery } from "@/lib/flowclean/queries";
import { FlowCleanMark } from "@/components/flowclean/brand";
import { FcThemeProvider } from "@/components/flowclean/theme";
import { FcOrgSwitcher } from "@/components/flowclean/org-switcher";
import { Button } from "@/components/ui/button";

/**
 * Raiz do FlowClean: resolve o acesso do usuário e separa as duas experiências.
 *  - Administrador/gestor → painel de gestão (/flowclean/...).
 *  - Higienizador → área de execução simplificada (/flowclean/app/...).
 * O servidor também valida o papel em cada chamada; este guard só direciona.
 */
export const Route = createFileRoute("/_authenticated/flowclean")({
  head: () => ({ meta: [{ title: "FlowClean" }] }),
  component: FlowCleanRoot,
  // Qualquer falha numa tela do FlowClean aparece como mensagem (e não como tela em branco).
  errorComponent: FlowCleanError,
});

function FlowCleanError({ error, reset }: { error: unknown; reset: () => void }) {
  return (
    <FcThemeProvider>
      <div data-product="flowclean" className="min-h-screen bg-background text-foreground">
        <CenteredMessage
          title="Não foi possível abrir esta tela"
          text={(error instanceof Error && error.message) || "Ocorreu um erro inesperado."}
        >
          <div className="flex gap-2">
            <Button variant="outline" onClick={reset}>
              Tentar novamente
            </Button>
            <Button asChild variant="ghost">
              <Link to="/flowclean/entrar">Voltar ao login</Link>
            </Button>
          </div>
        </CenteredMessage>
      </div>
    </FcThemeProvider>
  );
}

function FlowCleanRoot() {
  // Aplica a identidade do FlowClean também a diálogos e menus (renderizados fora desta árvore).
  useEffect(() => {
    const root = document.documentElement;
    root.dataset["product"] = "flowclean";
    return () => {
      delete root.dataset["product"];
    };
  }, []);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: session, isLoading, error, refetch } = useQuery(fcSessionQuery);

  let content: React.ReactNode;
  if (isLoading) {
    content = (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando FlowClean…
      </div>
    );
  } else if (error) {
    content = (
      <CenteredMessage title="Não foi possível abrir o FlowClean" text={(error as Error).message}>
        <Button variant="outline" onClick={() => void refetch()}>
          Tentar novamente
        </Button>
      </CenteredMessage>
    );
  } else if (!session) {
    content = (
      <CenteredMessage
        icon={<Lock className="h-5 w-5" />}
        title="Sem acesso ao FlowClean"
        text="Sua conta não está vinculada a uma empresa no FlowClean. Peça ao administrador para liberar seu acesso."
      >
        <Button asChild variant="outline">
          <Link to="/sistemas" search={{ escolher: true }}>
            Voltar à seleção de sistemas
          </Link>
        </Button>
      </CenteredMessage>
    );
  } else if (session.pendingActivation) {
    content = <ActivationScreen companyName={session.companyName} />;
  } else {
    const inCleanerArea = pathname === "/flowclean/app" || pathname.startsWith("/flowclean/app/");
    if (session.role === "cleaner" && !inCleanerArea)
      content = <Navigate to="/flowclean/app" replace />;
    else if (session.role !== "cleaner" && inCleanerArea)
      content = <Navigate to="/flowclean" replace />;
    else content = <Outlet />;
  }

  return (
    <FcThemeProvider>
      <div data-product="flowclean" className="min-h-screen bg-background text-foreground">
        {content}
      </div>
    </FcThemeProvider>
  );
}

function CenteredMessage({
  icon,
  title,
  text,
  children,
}: {
  icon?: React.ReactNode;
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-center">
      {icon ? (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          {icon}
        </span>
      ) : (
        <FlowCleanMark className="h-12 w-12" />
      )}
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

function ActivationScreen({ companyName }: { companyName: string }) {
  const queryClient = useQueryClient();
  const activate = useServerFn(activateFc);
  const mutation = useMutation({
    mutationFn: () => activate(),
    onSuccess: async () => {
      toast.success("FlowClean ativado para a sua empresa");
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
      await queryClient.invalidateQueries({ queryKey: ["my-products"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const features = [
    { icon: CalendarCheck, text: "Agenda de serviços com status, fotos e histórico" },
    { icon: Users, text: "Cadastro e acompanhamento de higienizadores" },
    { icon: ClipboardCheck, text: "Checklist automático em cada atendimento" },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="card-soft w-full max-w-md p-8">
        <FlowCleanMark className="h-12 w-12" />
        <h1 className="mt-4 text-xl font-semibold">Ativar o FlowClean</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gestão operacional de higienização para{" "}
          <strong className="text-foreground">{companyName}</strong>. Os dados do FlowClean ficam
          separados do LeadFlow.
        </p>
        <ul className="mt-5 space-y-2.5">
          {features.map((f) => (
            <li key={f.text} className="flex items-center gap-2.5 text-sm">
              <f.icon className="h-4 w-4 shrink-0 text-primary" /> {f.text}
            </li>
          ))}
        </ul>
        <Button
          className="mt-6 w-full"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Ativar FlowClean
        </Button>
        <Button asChild variant="ghost" className="mt-2 w-full">
          <Link to="/sistemas" search={{ escolher: true }}>
            Voltar
          </Link>
        </Button>
        <div className="mt-4 border-t border-border pt-4 [&:not(:has(button))]:hidden">
          <p className="mb-2 text-xs text-muted-foreground">
            Ou abrir o FlowClean de outra empresa:
          </p>
          <FcOrgSwitcher />
        </div>
      </div>
    </div>
  );
}
