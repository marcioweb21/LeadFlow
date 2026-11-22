import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, LogOut, Sparkles } from "lucide-react";
import { myProductsQuery } from "@/lib/flowclean/queries";
import {
  availableProducts,
  PRODUCTS,
  productEntry,
  type ProductKey,
} from "@/lib/platform-products";
import { clearStoredSession } from "@/lib/auth-session";
import { FlowCleanMark } from "@/components/flowclean/brand";
import { Button } from "@/components/ui/button";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/sistemas")({
  validateSearch: (search) => z.object({ escolher: z.boolean().optional() }).parse(search),
  head: () => ({ meta: [{ title: "Escolha o sistema" }] }),
  component: SystemSelect,
});

function SystemSelect() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { escolher } = Route.useSearch();
  const { data, isLoading, error, refetch } = useQuery(myProductsQuery);
  const available = data ? availableProducts(data) : [];

  // Com um único sistema liberado, a tela de seleção é pulada.
  useEffect(() => {
    if (!data || escolher) return;
    if (available.length === 1)
      void navigate({ to: productEntry(available[0]!, data), replace: true });
  }, [data, escolher, available, navigate]);

  const open = (key: ProductKey) => {
    if (!data) return;
    void navigate({ to: productEntry(key, data) });
  };

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearStoredSession();
    await navigate({ to: "/auth", replace: true });
  };

  if (isLoading || (data && available.length === 1 && !escolher)) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Carregando…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-muted-foreground">Não foi possível carregar seus sistemas.</p>
        <Button variant="outline" onClick={() => void refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex max-w-4xl flex-col px-4 py-10 sm:py-16">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Plataforma
          </p>
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            <LogOut className="mr-1.5 h-4 w-4" /> Sair
          </Button>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          Escolha o ambiente de trabalho
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Cada sistema tem seus próprios módulos e dados. Você pode voltar a esta tela quando
          quiser.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {PRODUCTS.filter((p) => available.includes(p.key)).map((product) => {
            const pending = product.key === "flowclean" && data?.flowclean?.pendingActivation;
            return (
              <button
                key={product.key}
                onClick={() => open(product.key)}
                className={
                  product.key === "flowclean"
                    ? "group relative overflow-hidden rounded-2xl border border-transparent bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-left text-white shadow-sm transition hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    : "group card-soft relative overflow-hidden p-6 text-left transition hover:border-primary/40 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                }
              >
                <div className="flex items-center gap-3">
                  {product.key === "flowclean" ? (
                    <FlowCleanMark className="h-11 w-11" />
                  ) : (
                    <img src={product.logo ?? ""} alt="" className="h-11 w-11 object-contain" />
                  )}
                  <h2 className="text-xl font-semibold">{product.name}</h2>
                </div>
                <p
                  className={
                    product.key === "flowclean"
                      ? "mt-4 text-sm text-white/85"
                      : "mt-4 text-sm text-muted-foreground"
                  }
                >
                  {product.description}
                </p>
                {product.key === "flowclean" && data?.flowclean && (
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">
                    <Sparkles className="h-3.5 w-3.5" />
                    {pending
                      ? "Ativar para minha empresa"
                      : data.flowclean.role === "cleaner"
                        ? "Área do higienizador"
                        : data.flowclean.role === "manager"
                          ? "Acesso de gestor"
                          : "Acesso de administrador"}
                  </p>
                )}
                <span
                  className={
                    product.key === "flowclean"
                      ? "mt-6 inline-flex items-center gap-1 text-sm font-semibold"
                      : "mt-6 inline-flex items-center gap-1 text-sm font-semibold text-primary"
                  }
                >
                  Acessar{" "}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
