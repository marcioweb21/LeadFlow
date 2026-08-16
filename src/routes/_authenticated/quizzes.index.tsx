import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, ExternalLink, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, relativeTime } from "@/components/ui-bits";
import { listQuizzes, createQuiz, duplicateQuiz, deleteQuiz, setQuizStatus } from "@/lib/quiz.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/quizzes/")({
  head: () => ({
    meta: [
      { title: "Quizzes de qualificação — Operação Comercial" },
      { name: "description", content: "Crie quizzes com pontuação, classificação automática de leads e página pública compartilhável." },
      { property: "og:title", content: "Quizzes de qualificação" },
      { property: "og:description", content: "Quizzes com score e classificação automática de leads." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuizzesPage,
});

function QuizzesPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const fetchQuizzes = useServerFn(listQuizzes);
  const create = useServerFn(createQuiz);
  const duplicate = useServerFn(duplicateQuiz);
  const remove = useServerFn(deleteQuiz);
  const status = useServerFn(setQuizStatus);

  const { data, isLoading } = useQuery({ queryKey: ["quizzes"], queryFn: () => fetchQuizzes() });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["quizzes"] });

  const createMutation = useMutation({
    mutationFn: () => create({ data: { name } }),
    onSuccess: () => {
      setName("");
      toast.success("Quiz criado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Quizzes" subtitle="Capte e qualifique leads automaticamente com pontuação.">
      <div className="mb-4 flex max-w-md gap-2">
        <Input placeholder="Nome do novo quiz" value={name} onChange={(e) => setName(e.target.value)} />
        <Button disabled={name.trim().length < 2 || createMutation.isPending} onClick={() => createMutation.mutate()}>
          <Plus className="mr-1.5 h-4 w-4" /> Criar
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : (data?.length ?? 0) === 0 ? (
        <EmptyState title="Nenhum quiz ainda" description="Crie o primeiro quiz de qualificação." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data?.map((quiz) => (
            <div key={quiz.id} className="card-soft flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{quiz.name}</p>
                  <p className="truncate text-xs text-muted-foreground">/q/{quiz.slug}</p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    quiz.status === "published" ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground",
                  )}
                >
                  {quiz.status === "published" ? "Publicado" : "Rascunho"}
                </span>
              </div>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{quiz.description ?? "Sem descrição"}</p>
              <p className="mt-3 text-xs text-muted-foreground">Criado {relativeTime(quiz.created_at)}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/quizzes/$quizId/editor" params={{ quizId: quiz.id }}>
                  <Button size="sm">Editar</Button>
                </Link>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await status({ data: { id: quiz.id, status: quiz.status === "published" ? "draft" : "published" } });
                    toast.success(quiz.status === "published" ? "Despublicado" : "Publicado");
                    invalidate();
                  }}
                >
                  {quiz.status === "published" ? "Despublicar" : "Publicar"}
                </Button>
                <a href={`/q/${quiz.slug}`} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="ghost"><ExternalLink className="h-4 w-4" /></Button>
                </a>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await duplicate({ data: { id: quiz.id } });
                    toast.success("Quiz duplicado");
                    invalidate();
                  }}
                >
                  <Copy className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await remove({ data: { id: quiz.id } });
                    toast.success("Quiz excluído");
                    invalidate();
                  }}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
