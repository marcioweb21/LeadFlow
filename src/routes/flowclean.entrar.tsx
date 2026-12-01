import { useEffect, useState } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarCheck, ClipboardCheck, Loader2, Sparkles } from "lucide-react";
import { signInWithPassword } from "@/lib/auth.functions";
import { clearStoredSession, storeSession } from "@/lib/auth-session";
import { FlowCleanMark } from "@/components/flowclean/brand";
import { FcThemeProvider, FcThemeToggle } from "@/components/flowclean/theme";
import { InstallAppLink } from "@/components/install-app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Tela de login própria do FlowClean (separada do /auth do LeadFlow).
 * Só e-mail e senha: higienizadores não entram com Google, e o cadastro deles
 * acontece pelo link de convite (/flowclean/convite/...).
 */
export const Route = createFileRoute("/flowclean/entrar")({
  head: () => ({
    meta: [
      { title: "Entrar — FlowClean" },
      {
        name: "description",
        content: "Acesse o FlowClean: gestão de serviços de higienização de estofados.",
      },
    ],
  }),
  // Quem já está logado vai direto para o FlowClean. Usa o mesmo critério do guard de
  // /_authenticated (sessão do cliente de login); com critérios diferentes, uma sessão
  // que um aceita e o outro recusa ficaria num vai-e-volta infinito de redirecionamentos.
  beforeLoad: async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase.auth.getSession();
    if (!error && data.session) throw redirect({ to: "/flowclean" });
  },
  component: FlowCleanLogin,
});

type Mode = "entrar" | "esqueci";

const friendlyError = (message: string) =>
  message === "Failed to fetch"
    ? "O serviço de acesso não respondeu. Tente novamente em instantes."
    : /invalid login credentials/i.test(message)
      ? "E-mail ou senha inválidos."
      : /email not confirmed/i.test(message)
        ? "Confirme seu e-mail antes de entrar."
        : /rate limit|too many|security purposes/i.test(message)
          ? "Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente."
          : message;

function FlowCleanLogin() {
  // Mesma identidade visual (azul) do restante do FlowClean, inclusive em diálogos.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset["product"] = "flowclean";
    return () => {
      delete root.dataset["product"];
    };
  }, []);

  return (
    <FcThemeProvider>
      <div data-product="flowclean" className="min-h-screen bg-background text-foreground">
        <LoginContent />
      </div>
    </FcThemeProvider>
  );
}

function LoginContent() {
  const navigate = useNavigate();
  const authenticate = useServerFn(signInWithPassword);
  const [mode, setMode] = useState<Mode>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    setLoading(true);
    try {
      if (mode === "entrar") {
        clearStoredSession();
        const result = await authenticate({ data: { email: cleanEmail, password } });
        storeSession(result.session);
        // O FlowClean decide a área: gestão (admin/gestor) ou painel do higienizador.
        await navigate({ to: "/flowclean", replace: true });
        return;
      }
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/redefinir-senha?produto=flowclean`,
      });
      if (error) throw error;
      // Mesma resposta exista ou não a conta, para não revelar quem é cliente.
      setResetSent(true);
    } catch (err) {
      toast.error(friendlyError(err instanceof Error ? err.message : "Não foi possível concluir."));
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: CalendarCheck, text: "Sua agenda de serviços do dia, com endereço e rota" },
    { icon: ClipboardCheck, text: "Checklist, fotos e status de cada atendimento" },
    { icon: Sparkles, text: "Gestão de higienizadores, clientes e financeiro" },
  ];

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col items-center justify-center bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 p-10 text-white lg:flex">
        <div className="max-w-md space-y-6">
          <FlowCleanMark className="h-14 w-14 bg-white/15 ring-white/30" />
          <h2 className="text-3xl font-semibold leading-tight">
            Higienização profissional, do agendamento ao serviço concluído.
          </h2>
          <ul className="space-y-3">
            {features.map((f) => (
              <li key={f.text} className="flex items-center gap-3 text-sm text-white/90">
                <f.icon className="h-5 w-5 shrink-0" /> {f.text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="relative flex flex-col items-center justify-center px-4 py-12">
        <div className="absolute right-4 top-4">
          <FcThemeToggle />
        </div>
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="flex flex-col items-center text-center">
            <FlowCleanMark className="h-12 w-12" />
            <h1 className="mt-4 text-xl font-semibold">
              {mode === "entrar" ? "Entrar no FlowClean" : "Esqueci a senha"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "entrar"
                ? "Acesse com seu e-mail e senha."
                : "Informe seu e-mail e enviaremos um link para criar uma nova senha."}
            </p>
          </div>

          {resetSent ? (
            <div className="space-y-4 rounded-lg border bg-muted/40 p-4 text-center text-sm">
              <p>
                Se houver uma conta com este e-mail, enviamos um link para{" "}
                <strong className="break-all">{email.trim().toLowerCase()}</strong>.
              </p>
              <p className="text-muted-foreground">
                Clique no botão do e-mail para criar a nova senha. Não chegou? Confira o spam.
              </p>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setResetSent(false);
                  setMode("entrar");
                }}
              >
                Voltar para o login
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="fc-email">E-mail</Label>
                <Input
                  id="fc-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              {mode === "entrar" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="fc-password">Senha</Label>
                    <button
                      type="button"
                      className="text-xs font-medium text-primary hover:underline"
                      onClick={() => {
                        setMode("esqueci");
                        setPassword("");
                      }}
                    >
                      Esqueci a senha
                    </button>
                  </div>
                  <Input
                    id="fc-password"
                    type="password"
                    autoComplete="current-password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loading ? "Aguarde…" : mode === "entrar" ? "Entrar" : "Enviar link"}
              </Button>

              {mode === "esqueci" && (
                <p className="text-center text-sm text-muted-foreground">
                  Lembrou a senha?{" "}
                  <button
                    type="button"
                    className="font-medium text-primary hover:underline"
                    onClick={() => setMode("entrar")}
                  >
                    Entrar
                  </button>
                </p>
              )}
              {mode === "entrar" && (
                <p className="text-center text-xs text-muted-foreground">
                  Higienizador novo? Peça à empresa o link de convite para fazer seu cadastro.
                </p>
              )}
            </>
          )}
        </form>
        <div className="mt-6 flex flex-col items-center gap-2">
          <InstallAppLink />
          <Link to="/auth" className="text-xs text-muted-foreground hover:underline">
            Acessar o LeadFlow
          </Link>
        </div>
      </div>
    </div>
  );
}
