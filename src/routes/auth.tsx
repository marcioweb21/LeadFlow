import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { signInWithPassword } from "@/lib/auth.functions";
import { clearStoredSession, storeSession } from "@/lib/auth-session";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Operação Comercial para Agências" },
      {
        name: "description",
        content:
          "Acesse o sistema operacional comercial da sua agência: leads, pipeline inteligente, tarefas e quizzes.",
      },
      { property: "og:title", content: "Entrar — Operação Comercial" },
      { property: "og:description", content: "Acesse leads, pipeline inteligente, tarefas e quizzes da sua agência." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const authenticate = useServerFn(signInWithPassword);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const credentials = { email: email.trim().toLowerCase(), password };
      clearStoredSession();
      const result = await authenticate({ data: credentials });
      storeSession(result.session);
      await navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível autenticar";
      toast.error(
        message === "Failed to fetch"
          ? "O serviço de acesso não respondeu. Tente novamente em instantes."
          : message === "Invalid login credentials"
            ? "E-mail ou senha inválidos."
            : message,
      );
    } finally {
      setLoading(false);
    }
  };

  // Retorno do OAuth: o supabase-js resolve o code/hash da URL e nós copiamos a
  // sessão para o armazenamento próprio do app (fonte única lida pelos guards
  // de rota e pelo middleware das server functions).
  useEffect(() => {
    const url = new URL(window.location.href);
    const isOAuthReturn = url.searchParams.has("code") || window.location.hash.includes("access_token");
    if (!isOAuthReturn) return;

    let cancelled = false;
    void (async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (error || !data.session?.user) {
          toast.error("Não foi possível concluir o login com Google.");
          return;
        }
        const session = data.session;
        storeSession({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
          expires_at: session.expires_at,
          expires_in: session.expires_in,
          token_type: session.token_type,
          user: { id: session.user.id, email: session.user.email },
        });
        window.history.replaceState({}, "", url.pathname);
        await navigate({ to: "/dashboard", replace: true });
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "Falha no login com Google");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const google = async () => {
    // OAuth nativo do Supabase — sem intermediários externos.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) {
      toast.error(
        /provider is not enabled|Unsupported provider/i.test(error.message)
          ? "Login com Google ainda não está habilitado no backend."
          : error.message,
      );
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col items-center justify-center bg-primary p-10 text-primary-foreground lg:flex">
        <div className="max-w-md space-y-4 text-center">
          <h2 className="text-3xl font-semibold leading-tight">
            Qual lead precisa da sua atenção agora e o que fazer com ele?
          </h2>
          <p className="text-sm opacity-80">
            Quiz, qualificação, CRM, pipeline inteligente e tarefas do SDR num único fluxo. Cada ação alimenta a
            próxima.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center px-4 py-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="flex flex-col items-center">
            <img src="/leadflow-logo.png" alt="LeadFlow" className="h-9 w-auto object-contain" />
            <h1 className="mt-5 text-xl font-semibold">Entrar na sua conta</h1>
            <p className="mt-1 text-sm text-muted-foreground">Acesso restrito ao time da agência.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Aguarde…" : "Entrar"}
          </Button>
          <Button type="button" variant="outline" className="w-full" onClick={google}>
            Continuar com Google
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Uso interno. Novos acessos são criados por um administrador em Configurações → Time e papéis.
          </p>
        </form>
      </div>
    </div>
  );
}
