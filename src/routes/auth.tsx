import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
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

/**
 * Uma sessão corrompida/expirada no navegador faz o cliente entrar em um loop de
 * refresh_token que falha ("Failed to fetch") e bloqueia o próprio login.
 * Limpamos qualquer resíduo antes de autenticar.
 */
function clearStaleSession() {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("sb-") && key.includes("-auth-token")) window.localStorage.removeItem(key);
    }
  } catch {
    /* storage indisponível */
  }
}

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session) clearStaleSession();
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const credentials = { email: email.trim().toLowerCase(), password };
      let result = await supabase.auth.signInWithPassword(credentials);

      // Se falhar por rede, o culpado costuma ser um token antigo em loop de refresh:
      // encerramos a sessão local e tentamos uma única vez novamente.
      if (result.error?.message === "Failed to fetch") {
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
        clearStaleSession();
        await new Promise((resolve) => window.setTimeout(resolve, 800));
        result = await supabase.auth.signInWithPassword(credentials);
      }


      const { error } = result;
      if (error) throw error;
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) throw userError ?? new Error("Não foi possível validar o acesso");
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível autenticar";
      toast.error(
        message === "Failed to fetch"
          ? "Não foi possível conectar ao login. Verifique sua internet e tente novamente."
          : message === "Invalid login credentials"
            ? "E-mail ou senha inválidos."
            : message,
      );
    } finally {
      setLoading(false);
    }
  };

  const google = async () => {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) {
      toast.error("Falha no login com Google");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/dashboard" });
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
