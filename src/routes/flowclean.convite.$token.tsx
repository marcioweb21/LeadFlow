import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { checkCleanerInviteFn, registerCleanerFromInviteFn } from "@/lib/flowclean.functions";
import { signInWithPassword } from "@/lib/auth.functions";
import { clearStoredSession, storeSession } from "@/lib/auth-session";
import { formatCpf, isValidCpf } from "@/lib/flowclean/shared";
import { FlowCleanMark } from "@/components/flowclean/brand";
import { FcThemeProvider } from "@/components/flowclean/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Ficha de cadastro aberta pelo link que a empresa manda ao higienizador (sem login). */
export const Route = createFileRoute("/flowclean/convite/$token")({
  head: () => ({
    meta: [
      { title: "Cadastro de higienizador — FlowClean" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CleanerInvitePage,
});

type Form = {
  fullName: string;
  email: string;
  password: string;
  confirm: string;
  phone: string;
  cpf: string;
  mei: string;
  serviceRegion: string;
  birthDate: string;
  address: string;
};

const EMPTY: Form = {
  fullName: "",
  email: "",
  password: "",
  confirm: "",
  phone: "",
  cpf: "",
  mei: "",
  serviceRegion: "",
  birthDate: "",
  address: "",
};

function CleanerInvitePage() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset["product"] = "flowclean";
    return () => {
      delete root.dataset["product"];
    };
  }, []);
  return (
    <FcThemeProvider>
      <div data-product="flowclean" className="min-h-screen bg-muted/30 text-foreground">
        <InviteContent />
      </div>
    </FcThemeProvider>
  );
}

function InviteContent() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const register = useServerFn(registerCleanerFromInviteFn);
  const authenticate = useServerFn(signInWithPassword);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [done, setDone] = useState(false);
  const [autoLoginFailed, setAutoLoginFailed] = useState(false);

  const check = useQuery({
    queryKey: ["fc", "cleaner-invite", token],
    queryFn: () => checkCleanerInviteFn({ data: { token } }),
    retry: false,
    refetchOnWindowFocus: false,
  });

  // Dados que a empresa já cadastrou (convite de um cadastro existente) entram preenchidos.
  const prefill = check.data?.valid ? check.data.prefill : null;
  useEffect(() => {
    if (!prefill) return;
    setForm((f) => ({
      ...f,
      fullName: f.fullName || prefill.fullName,
      email: f.email || prefill.email,
      phone: f.phone || prefill.phone,
      address: f.address || prefill.address,
      birthDate: f.birthDate || prefill.birthDate,
      serviceRegion: f.serviceRegion || prefill.serviceRegion,
    }));
  }, [prefill]);

  const submit = useMutation({
    mutationFn: async () => {
      await register({
        data: {
          token,
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          phone: form.phone || null,
          cpf: form.cpf,
          mei: form.mei || null,
          serviceRegion: form.serviceRegion,
          birthDate: form.birthDate || null,
          address: form.address || null,
        },
      });
      // Já deixa o profissional logado com o e-mail e a senha que acabou de criar.
      try {
        clearStoredSession();
        const result = await authenticate({
          data: { email: form.email.trim().toLowerCase(), password: form.password },
        });
        storeSession(result.session);
        return true;
      } catch {
        return false;
      }
    },
    onSuccess: async (loggedIn) => {
      setDone(true);
      if (loggedIn) {
        setTimeout(() => void navigate({ to: "/flowclean", replace: true }), 1200);
      } else {
        setAutoLoginFailed(true);
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Partial<Record<keyof Form, string>> = {};
    if (form.fullName.trim().length < 2) next.fullName = "Informe seu nome completo.";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "E-mail inválido.";
    if (!isValidCpf(form.cpf)) next.cpf = "CPF inválido.";
    if (form.serviceRegion.trim().length < 2)
      next.serviceRegion = "Informe a região em que você atende.";
    if (form.password.length < 8) next.password = "Mínimo de 8 caracteres.";
    if (form.confirm !== form.password) next.confirm = "As senhas não são iguais.";
    setErrors(next);
    if (Object.keys(next).length === 0) submit.mutate();
  };

  const field = (
    id: keyof Form,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
    hint?: string,
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`inv-${id}`}>{label}</Label>
      <Input id={`inv-${id}`} value={form[id]} onChange={set(id)} {...props} />
      {errors[id] ? (
        <p className="text-xs text-destructive">{errors[id]}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-4 py-10">
      <div className="card-soft p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <FlowCleanMark className="h-12 w-12" />
          <h1 className="mt-4 text-xl font-semibold">Cadastro de higienizador</h1>
        </div>

        {check.isLoading ? (
          <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Validando convite…
          </p>
        ) : check.error ? (
          <div className="mt-6 space-y-3 text-center">
            <p className="text-sm text-muted-foreground">
              Não foi possível validar o convite. Confira o link ou tente novamente.
            </p>
            <Button variant="outline" onClick={() => void check.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : !check.data?.valid ? (
          <div className="mt-6 space-y-3 text-center">
            <p className="text-sm text-muted-foreground">{check.data?.reason}</p>
            <Button asChild variant="outline">
              <Link to="/flowclean/entrar">Ir para o login</Link>
            </Button>
          </div>
        ) : done ? (
          <div className="mt-6 space-y-3 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <p className="font-medium">Cadastro concluído!</p>
            {autoLoginFailed ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Entre com o e-mail e a senha que você acabou de criar.
                </p>
                <Button asChild>
                  <Link to="/flowclean/entrar">Entrar</Link>
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Abrindo o seu painel…</p>
            )}
          </div>
        ) : (
          <>
            <p className="mt-1 text-center text-sm text-muted-foreground">
              <strong className="text-foreground">{check.data.companyName}</strong> convidou você
              para atuar como higienizador. Preencha a ficha para criar o seu acesso.
            </p>
            <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
              {field("fullName", "Nome completo *", { autoComplete: "name", maxLength: 120 })}
              <div className="grid gap-3 sm:grid-cols-2">
                {field("cpf", "CPF *", {
                  inputMode: "numeric",
                  autoComplete: "off",
                  placeholder: "000.000.000-00",
                  value: form.cpf,
                  onChange: (e) => setForm((f) => ({ ...f, cpf: formatCpf(e.target.value) })),
                })}
                {field("mei", "MEI (CNPJ)", {
                  autoComplete: "off",
                  maxLength: 30,
                  placeholder: "Se tiver MEI",
                })}
                {field("phone", "Telefone / WhatsApp", { inputMode: "tel", autoComplete: "tel" })}
                {field("birthDate", "Data de nascimento", { type: "date" })}
              </div>
              {field("serviceRegion", "Região em que você atende *", {
                maxLength: 200,
                placeholder: "Ex.: Zona Sul e Centro de São Paulo",
              })}
              {field("address", "Endereço", { autoComplete: "street-address", maxLength: 300 })}

              <div className="space-y-3 border-t border-border pt-4">
                <p className="text-sm font-medium">Seu acesso</p>
                {field(
                  "email",
                  "E-mail *",
                  { type: "email", autoComplete: "email", maxLength: 160 },
                  "Você vai entrar com este e-mail.",
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  {field(
                    "password",
                    "Senha *",
                    { type: "password", autoComplete: "new-password", maxLength: 72 },
                    "Mínimo de 8 caracteres.",
                  )}
                  {field("confirm", "Repita a senha *", {
                    type: "password",
                    autoComplete: "new-password",
                    maxLength: 72,
                  })}
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submit.isPending}>
                {submit.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Concluir cadastro
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Já tem acesso?{" "}
                <Link to="/flowclean/entrar" className="font-medium text-primary hover:underline">
                  Entrar
                </Link>
              </p>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
