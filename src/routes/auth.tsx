import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { signInWithPassword } from "@/lib/auth.functions";
import { clearStoredSession, storeSession } from "@/lib/auth-session";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InstallAppLink } from "@/components/install-app";
import { Label } from "@/components/ui/label";

type Mode = "entrar" | "criar" | "esqueci";

const MODE_TEXT: Record<Mode, { title: string; subtitle: string; submit: string }> = {
  entrar: { title: "Entrar na sua conta", subtitle: "Acesse com seu e-mail e senha.", submit: "Entrar" },
  criar: { title: "Criar conta", subtitle: "Leva menos de um minuto.", submit: "Criar conta" },
  esqueci: {
    title: "Esqueci a senha",
    subtitle: "Informe seu e-mail e enviaremos um link para criar uma nova senha.",
    submit: "Enviar link",
  },
};

export const Route = createFileRoute("/auth")({
  validateSearch: (search) =>
    z.object({ modo: z.enum(["entrar", "criar", "esqueci"]).optional().catch(undefined) }).parse(search),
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
  const { modo } = Route.useSearch();
  const [mode, setMode] = useState<Mode>(modo ?? "entrar");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // Mensagem fixa após enviar e-mail (cadastro ou recuperação).
  const [sentTo, setSentTo] = useState<{ kind: "criar" | "esqueci"; email: string } | null>(null);

  useEffect(() => {
    if (modo) setMode(modo);
  }, [modo]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setSentTo(null);
    setPassword("");
    void navigate({ to: "/auth", search: next === "entrar" ? {} : { modo: next }, replace: true });
  };

  const friendlyError = (message: string) =>
    message === "Failed to fetch"
      ? "O serviço de acesso não respondeu. Tente novamente em instantes."
      : message === "Invalid login credentials"
        ? "E-mail ou senha inválidos."
        : /email not confirmed/i.test(message)
          ? "Confirme seu e-mail antes de entrar. Procure a mensagem na sua caixa de entrada (e no spam)."
          : /rate limit|too many|security purposes/i.test(message)
            ? "Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente."
            : /already registered|already been registered/i.test(message)
              ? "Este e-mail já tem conta. Use Entrar ou Esqueci a senha."
              : /at least/i.test(message)
                ? "A senha precisa ter pelo menos 6 caracteres."
                : message;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    setLoading(true);
    try {
      if (mode === "entrar") {
        clearStoredSession();
        const result = await authenticate({ data: { email: cleanEmail, password } });
        storeSession(result.session);
        await navigate({ to: "/sistemas", replace: true });
        return;
      }

      if (mode === "criar") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: name.trim() },
            // O link de confirmação volta para cá; o efeito abaixo conclui o login.
            emailRedirectTo: `${window.location.origin}/auth`,
          },
        });
        if (error) throw error;
        if (data.session?.user) {
          // Projeto sem confirmação de e-mail: já entra direto.
          const session = data.session;
          clearStoredSession();
          storeSession({
            access_token: session.access_token,
            refresh_token: session.refresh_token,
            expires_at: session.expires_at,
            expires_in: session.expires_in,
            token_type: session.token_type,
            user: { id: session.user.id, email: session.user.email },
          });
          await navigate({ to: "/sistemas", replace: true });
          return;
        }
        setSentTo({ kind: "criar", email: cleanEmail });
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (error) throw error;
      // Mesma resposta exista ou não a conta, para não revelar quem é cliente.
      setSentTo({ kind: "esqueci", email: cleanEmail });
    } catch (err) {
      toast.error(friendlyError(err instanceof Error ? err.message : "Não foi possível concluir."));
    } finally {
      setLoading(false);
    }
  };

  // Retorno do OAuth: o supabase-js resolve o code/hash da URL e nós copiamos a
  // sessão para o armazenamento próprio do app (fonte única lida pelos guards
  // de rota e pelo middleware das server functions).
  useEffect(() => {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    // Links de recuperação/convite antigos que caiam aqui vão para a tela de senha.
    if (hash.get("type") === "recovery" || hash.get("type") === "invite") {
      window.location.replace(`/redefinir-senha${window.location.hash}`);
      return;
    }
    const linkError = hash.get("error_description") ?? url.searchParams.get("error_description");
    if (linkError) {
      toast.error(
        /expired|invalid/i.test(linkError)
          ? "Este link expirou ou já foi usado. Entre com sua senha ou peça um novo."
          : linkError.replace(/\+/g, " "),
      );
      window.history.replaceState({}, "", url.pathname);
      return;
    }
    const isOAuthReturn = url.searchParams.has("code") || hash.has("access_token");
    if (!isOAuthReturn) return;

    let cancelled = false;
    void (async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (error || !data.session?.user) {
          toast.error("Não foi possível concluir o login. Tente novamente.");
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
        await navigate({ to: "/sistemas", replace: true });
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

      <div className="flex flex-col items-center justify-center px-4 py-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="flex flex-col items-center text-center">
            <img src="/leadflow-logo.png" alt="LeadFlow" className="h-9 w-auto object-contain" />
            <h1 className="mt-5 text-xl font-semibold">{MODE_TEXT[mode].title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{MODE_TEXT[mode].subtitle}</p>
          </div>

          {sentTo ? (
            <div className="space-y-4 rounded-lg border bg-muted/40 p-4 text-center text-sm">
              <p>
                {sentTo.kind === "criar"
                  ? "Enviamos um e-mail de confirmação para "
                  : "Se houver uma conta com este e-mail, enviamos um link para "}
                <strong className="break-all">{sentTo.email}</strong>.
              </p>
              <p className="text-muted-foreground">
                {sentTo.kind === "criar"
                  ? "Clique no botão do e-mail para ativar sua conta. Não chegou? Confira o spam."
                  : "Clique no botão do e-mail para criar a nova senha. Não chegou? Confira o spam."}
              </p>
              <Button type="button" variant="outline" className="w-full" onClick={() => switchMode("entrar")}>
                Voltar para o login
              </Button>
            </div>
          ) : (
            <>
              {mode === "criar" && (
                <div className="space-y-2">
                  <Label htmlFor="name">Seu nome</Label>
                  <Input
                    id="name"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    maxLength={120}
                  />
                </div>
              )}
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
              {mode !== "esqueci" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    {mode === "entrar" && (
                      <button
                        type="button"
                        className="text-xs font-medium text-primary hover:underline"
                        onClick={() => switchMode("esqueci")}
                      >
                        Esqueci a senha
                      </button>
                    )}
                  </div>
                  <Input
                    id="password"
                    type="password"
                    autoComplete={mode === "criar" ? "new-password" : "current-password"}
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  {mode === "criar" && (
                    <p className="text-xs text-muted-foreground">Mínimo de 6 caracteres.</p>
                  )}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Aguarde…" : MODE_TEXT[mode].submit}
              </Button>

              {mode !== "esqueci" && (
                <Button type="button" variant="outline" className="w-full" onClick={google}>
                  Continuar com Google
                </Button>
              )}

              <p className="text-center text-sm text-muted-foreground">
                {mode === "entrar" ? (
                  <>
                    Não tem conta?{" "}
                    <button type="button" className="font-medium text-primary hover:underline" onClick={() => switchMode("criar")}>
                      Criar conta
                    </button>
                  </>
                ) : (
                  <>
                    {mode === "criar" ? "Já tem conta? " : "Lembrou a senha? "}
                    <button type="button" className="font-medium text-primary hover:underline" onClick={() => switchMode("entrar")}>
                      Entrar
                    </button>
                  </>
                )}
              </p>
            </>
          )}
        </form>
        <div className="mt-6">
          <InstallAppLink />
        </div>
      </div>
    </div>
  );
}
