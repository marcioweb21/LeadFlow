import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clearStoredSession, storeSession } from "@/lib/auth-session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Destino dos links "redefinir senha" e "convite" enviados por e-mail.
 * O Supabase devolve uma sessão temporária no endereço; aqui o usuário escolhe
 * a senha e já entra no sistema.
 */
export const Route = createFileRoute("/redefinir-senha")({
  head: () => ({ meta: [{ title: "Definir senha — LeadFlow" }] }),
  component: ResetPasswordPage,
});

type LinkState = "checking" | "ready" | "invalid";

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<LinkState>("checking");
  const [isInvite, setIsInvite] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Lido antes do supabase-js consumir e limpar o hash do endereço.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    setIsInvite(hash.get("type") === "invite");
    const linkError = hash.get("error_description");

    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session?.user) {
        window.history.replaceState({}, "", window.location.pathname);
        setState("ready");
      } else {
        if (linkError) toast.error(linkError.replace(/\+/g, " "));
        setState("invalid");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("As senhas não conferem.");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session?.user) throw new Error("Sessão expirada. Peça um novo link.");
      clearStoredSession();
      storeSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at,
        expires_in: session.expires_in,
        token_type: session.token_type,
        user: { id: session.user.id, email: session.user.email },
      });
      toast.success(isInvite ? "Senha criada. Bem-vindo!" : "Senha alterada com sucesso.");
      // Quem pediu a nova senha pelo login do FlowClean volta para ele.
      const fromFlowClean =
        new URLSearchParams(window.location.search).get("produto") === "flowclean";
      await navigate({ to: fromFlowClean ? "/flowclean" : "/sistemas", replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível salvar a senha.";
      toast.error(
        /should be different/i.test(message)
          ? "A nova senha precisa ser diferente da anterior."
          : /at least/i.test(message)
            ? "A senha precisa ter pelo menos 6 caracteres."
            : message,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex flex-col items-center text-center">
          <img src="/leadflow-logo.png" alt="LeadFlow" className="h-9 w-auto object-contain" />
          <h1 className="mt-5 text-xl font-semibold">
            {isInvite ? "Crie sua senha" : "Redefinir senha"}
          </h1>
        </div>

        {state === "checking" && (
          <p className="text-center text-sm text-muted-foreground">Verificando o link…</p>
        )}

        {state === "invalid" && (
          <div className="space-y-4 text-center">
            <p className="text-sm text-muted-foreground">
              Este link é inválido ou já expirou. Peça um novo para continuar.
            </p>
            <Button asChild className="w-full">
              <Link to="/auth" search={{ modo: "esqueci" }}>
                Pedir novo link
              </Link>
            </Button>
          </div>
        )}

        {state === "ready" && (
          <form onSubmit={submit} className="space-y-4">
            <p className="text-center text-sm text-muted-foreground">
              Escolha uma senha com pelo menos 6 caracteres.
            </p>
            <div className="space-y-2">
              <Label htmlFor="password">Nova senha</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Repita a nova senha</Label>
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Salvando…" : "Salvar senha e entrar"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
