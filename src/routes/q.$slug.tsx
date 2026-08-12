import { useState } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { getPublicQuiz, submitQuiz } from "@/lib/public-quiz.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/q/$slug")({
  loader: async ({ params }) => {
    const data = await getPublicQuiz({ data: { slug: params.slug } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Quiz indisponível" }, { name: "robots", content: "noindex" }] };
    }
    const title = loaderData.quiz.name as string;
    const description = (loaderData.quiz.description as string) ?? "Responda em menos de 2 minutos e receba um diagnóstico personalizado.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center px-4 text-center">
      <div>
        <h1 className="text-xl font-semibold">Quiz não disponível</h1>
        <p className="mt-2 text-sm text-muted-foreground">Este quiz não existe ou não está publicado.</p>
      </div>
    </div>
  ),
  errorComponent: () => (
    <div className="flex min-h-screen items-center justify-center px-4 text-center">
      <p className="text-sm text-muted-foreground">Não foi possível carregar este quiz.</p>
    </div>
  ),
  component: PublicQuizPage,
});

function PublicQuizPage() {
  const data = Route.useLoaderData();
  const submit = useServerFn(submitQuiz);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { label: string; value: unknown }>>({});
  const [contact, setContact] = useState({ name: "", whatsapp: "", email: "", company: "", instagram: "" });
  const [sent, setSent] = useState(false);

  const questions = data.questions as {
    id: string;
    type: string;
    label: string;
    description: string | null;
    placeholder: string | null;
    field_key: string | null;
    required: boolean;
    options: { id: string; label: string; value: string }[];
  }[];

  const totalSteps = questions.length + 1;
  const isContactStep = step === questions.length;
  const current = questions[step];

  const mutation = useMutation({
    mutationFn: () => {
      const params = new URLSearchParams(window.location.search);
      const tracking: Record<string, string> = { landing_page: window.location.href };
      ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "ttclid"].forEach((k) => {
        const v = params.get(k);
        if (v) tracking[k] = v;
      });
      if (document.referrer) tracking["referrer"] = document.referrer;
      return submit({
        data: {
          quizId: data.quiz.id as string,
          answers: Object.entries(answers).map(([questionId, a]) => ({ questionId, label: a.label, value: a.value })),
          contact: {
            name: contact.name,
            whatsapp: contact.whatsapp || undefined,
            email: contact.email || undefined,
            company: contact.company || undefined,
            instagram: contact.instagram || undefined,
          },
          tracking,
        },
      });
    },
    onSuccess: () => setSent(true),
    onError: (e: Error) => toast.error(e.message),
  });

  const setAnswer = (question: (typeof questions)[number], label: string, value: unknown) =>
    setAnswers((a) => ({ ...a, [question.id]: { label: question.label, value: `${label}` } }));

  if (sent) {
    const thankYou = ((data.quiz.settings ?? {}) as Record<string, string>)["thankYou"] ?? "Obrigado! Em breve entraremos em contato.";
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
        <div className="card-soft max-w-md p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h1 className="mt-4 text-lg font-semibold">Respostas enviadas</h1>
          <p className="mt-2 text-sm text-muted-foreground">{thankYou}</p>
        </div>
      </div>
    );
  }

  const canAdvance = () => {
    if (isContactStep) return contact.name.trim().length > 1 && (contact.whatsapp.trim() || contact.email.trim());
    if (!current) return false;
    return !current.required || Boolean(answers[current.id]);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6">
          <h1 className="text-xl font-semibold">{data.quiz.name as string}</h1>
          {data.quiz.description && <p className="mt-1 text-sm text-muted-foreground">{data.quiz.description as string}</p>}
          <div className="mt-4 h-1.5 rounded-full bg-border">
            <div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / totalSteps) * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Passo {step + 1} de {totalSteps}</p>
        </div>

        <div className="card-soft space-y-4 p-6">
          {isContactStep ? (
            <>
              <p className="text-base font-medium">Para onde enviamos seu diagnóstico?</p>
              <div className="space-y-1.5">
                <Label>Nome*</Label>
                <Input value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>WhatsApp</Label>
                <Input value={contact.whatsapp} onChange={(e) => setContact({ ...contact, whatsapp: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>E-mail</Label>
                <Input type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Empresa</Label>
                <Input value={contact.company} onChange={(e) => setContact({ ...contact, company: e.target.value })} />
              </div>
            </>
          ) : current ? (
            <>
              <p className="text-base font-medium">
                {current.label}
                {current.required && <span className="text-destructive"> *</span>}
              </p>
              {current.description && <p className="text-sm text-muted-foreground">{current.description}</p>}

              {(current.type === "single" || current.type === "multiple") && (
                <div className="space-y-2">
                  {current.options.map((o) => {
                    const selected = answers[current.id]?.value === o.label;
                    return (
                      <button
                        key={o.id}
                        onClick={() => setAnswer(current, o.label, o.value)}
                        className={cn(
                          "w-full rounded-lg border px-4 py-3 text-left text-sm transition-colors",
                          selected ? "border-primary bg-primary/5 font-medium" : "border-border hover:bg-muted",
                        )}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {["text", "email", "phone", "number"].includes(current.type) && (
                <Input
                  type={current.type === "number" ? "number" : current.type === "email" ? "email" : "text"}
                  placeholder={current.placeholder ?? ""}
                  value={(answers[current.id]?.value as string) ?? ""}
                  onChange={(e) => setAnswer(current, e.target.value, e.target.value)}
                />
              )}

              {current.type === "textarea" && (
                <Textarea
                  rows={4}
                  placeholder={current.placeholder ?? ""}
                  value={(answers[current.id]?.value as string) ?? ""}
                  onChange={(e) => setAnswer(current, e.target.value, e.target.value)}
                />
              )}
            </>
          ) : null}

          <div className="flex gap-2 pt-2">
            {step > 0 && (
              <Button variant="outline" onClick={() => setStep((s) => s - 1)}>Voltar</Button>
            )}
            {isContactStep ? (
              <Button className="flex-1" disabled={!canAdvance() || mutation.isPending} onClick={() => mutation.mutate()}>
                {mutation.isPending ? "Enviando…" : "Enviar respostas"}
              </Button>
            ) : (
              <Button className="flex-1" disabled={!canAdvance()} onClick={() => setStep((s) => s + 1)}>
                Continuar
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
