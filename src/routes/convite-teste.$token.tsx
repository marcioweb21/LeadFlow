import { useState } from "react";
import { createFileRoute, useParams } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { checkTestInvite, requestTestAccount } from "@/lib/test-accounts.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/convite-teste/$token")({
  head: () => ({
    meta: [
      { title: "Convite de teste — Lead Flow" },
      {
        name: "description",
        content: "Solicite acesso de teste ao Lead Flow, o sistema comercial para agências de marketing e vendas.",
      },
      { property: "og:title", content: "Convite de teste — Lead Flow" },
      { property: "og:description", content: "Peça acesso de teste ao Lead Flow com aprovação do administrador." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TestInvitePage,
});

function TestInvitePage() {
  const { token } = useParams({ from: "/convite-teste/$token" });
  const [form, setForm] = useState({ name: "", email: "", password: "", company: "" });
  const [sent, setSent] = useState<null | { autoApproved: boolean }>(null);

  const check = useQuery({
    queryKey: ["test-invite", token],
    queryFn: () => checkTestInvite({ data: { token } }),
    retry: false,
  });

  const submit = useMutation({
    mutationFn: () => requestTestAccount({ data: { token, ...form } }),
    onSuccess: (result) => setSent({ autoApproved: result?.autoApproved === true }),
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar a solicitação"),
  });


  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-5 rounded-xl border bg-card p-6 shadow-sm">
        {check.isLoading ? (
          <p className="text-sm text-muted-foreground">Validando convite…</p>
        ) : !check.data?.valid ? (
          <>
            <h1 className="text-lg font-semibold">Convite indisponível</h1>
            <p className="text-sm text-muted-foreground">
              {check.data?.reason ?? "Este convite expirou ou foi revogado."}
            </p>
          </>
        ) : sent ? (
          <>
            <h1 className="text-lg font-semibold">{sent.autoApproved ? "Conta liberada" : "Solicitação enviada"}</h1>
            <p className="text-sm text-muted-foreground">
              {sent.autoApproved
                ? "Sua conta de teste já está ativa. Entre com o e-mail e a senha que você cadastrou para começar a usar o Lead Flow."
                : "Sua solicitação foi enviada. Aguarde a aprovação do administrador. Você receberá o acesso com as credenciais cadastradas assim que a conta for liberada."}
            </p>
          </>

        ) : (
          <>
            <div className="space-y-1">
              <h1 className="text-lg font-semibold">Você recebeu um convite para testar o Lead Flow</h1>
              <p className="text-sm text-muted-foreground">
                Preencha os dados abaixo. O acesso é liberado após aprovação do administrador.
              </p>
            </div>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                submit.mutate();
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="name">Nome</Label>
                <Input id="name" value={form.name} onChange={set("name")} required minLength={2} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" value={form.email} onChange={set("email")} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Senha</Label>
                <Input
                  id="password"
                  type="password"
                  value={form.password}
                  onChange={set("password")}
                  required
                  minLength={8}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company">Nome da empresa/operação</Label>
                <Input id="company" value={form.company} onChange={set("company")} required minLength={2} />
              </div>
              <Button type="submit" className="w-full" disabled={submit.isPending}>
                {submit.isPending ? "Enviando…" : "Solicitar acesso"}
              </Button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
