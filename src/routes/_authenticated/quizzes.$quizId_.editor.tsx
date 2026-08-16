import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, CheckCircle2, ExternalLink, History, PlayCircle, Rocket, Save } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { FlowBuilder } from "@/components/flow/builder";
import { FlowCanvas } from "@/components/flow/canvas";
import { BlockProperties } from "@/components/flow/builder";
import { FlowRunner } from "@/components/flow/runner";
import { ensureFlowWorkspace, listFlowCalendars, publishFlowDraft, restoreFlowVersion, saveFlowDraft } from "@/lib/flow.functions";
import { validateFlow } from "@/lib/flow/engine";
import { DEFAULT_DESIGN, flatBlocks, type FlowDoc } from "@/lib/flow/types";
import { FormLeadsPanel } from "@/components/form-leads-panel";
import { FormAnalyticsPanel } from "@/components/form-analytics-panel";
import { getQuiz, listSegments, setQuizStatus, updateQuizMeta } from "@/lib/quiz.functions";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/_authenticated/quizzes/$quizId_/editor")({
  head: () => ({
    meta: [
      { title: "Construtor de funil — LeadFlow" },
      { name: "description", content: "Construa etapas, lógica condicional e caminhos do seu funil em um canvas visual, com rascunho e publicação segura." },
      { property: "og:title", content: "Construtor de funil" },
      { property: "og:description", content: "Canvas visual, lógica por resposta e publicação com histórico de versões." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FlowEditor,
});

type Tab = "builder" | "flow" | "design" | "analytics" | "leads" | "settings";

const TABS: { id: Tab; label: string }[] = [
  { id: "builder", label: "Construtor" },
  { id: "flow", label: "Fluxo" },
  { id: "design", label: "Design" },
  { id: "analytics", label: "Analytics" },
  { id: "leads", label: "Leads" },
  { id: "settings", label: "Configurações" },
];

function FlowEditor() {
  const { quizId } = Route.useParams();
  const ensure = useServerFn(ensureFlowWorkspace);
  const save = useServerFn(saveFlowDraft);
  const publish = useServerFn(publishFlowDraft);
  const restore = useServerFn(restoreFlowVersion);
  const fetchCalendars = useServerFn(listFlowCalendars);

  const workspace = useQuery({ queryKey: ["flow-workspace", quizId], queryFn: () => ensure({ data: { quizId } }) });
  const calendars = useQuery({ queryKey: ["flow-calendars"], queryFn: () => fetchCalendars() });

  const [tab, setTab] = useState<Tab>("builder");
  const [doc, setDoc] = useState<FlowDoc | null>(null);
  const [dirty, setDirty] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tester, setTester] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (workspace.data?.draft && !doc) setDoc(workspace.data.draft.doc as unknown as FlowDoc);
  }, [workspace.data, doc]);

  const issues = useMemo(() => (doc ? validateFlow(doc) : []), [doc]);
  const errors = issues.filter((i) => i.level === "error");
  const selected = useMemo(() => (doc ? flatBlocks(doc).find((f) => f.block.id === selectedId) ?? null : null), [doc, selectedId]);

  const change = (next: FlowDoc) => {
    setDoc(next);
    setDirty(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => save({ data: { draftId: workspace.data!.draft!.id, doc: doc as never, label: null } }),
    onSuccess: () => {
      setDirty(false);
      toast.success("Rascunho salvo");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const publishMutation = useMutation({
    mutationFn: async () => publish({ data: { draftId: workspace.data!.draft!.id, doc: doc as never } }),
    onSuccess: () => {
      setConfirmPublish(false);
      setDirty(false);
      toast.success("Nova versão publicada");
      workspace.refetch();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (workspace.isLoading || !doc) {
    return (
      <AppShell title="Construtor de funil">
        <p className="p-6 text-sm text-muted-foreground">Carregando construtor…</p>
      </AppShell>
    );
  }

  const data = workspace.data!;
  const published = data.published as any;
  const draft = data.draft as any;

  return (
    <AppShell title={data.quiz.name as string} subtitle="Construtor visual de funil">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/quizzes/$quizId" params={{ quizId }}>
                <ArrowLeft className="size-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-lg font-semibold">{data.quiz.name}</h1>
              <p className="text-xs text-muted-foreground">Construtor visual de funil — nova camada de edição</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setTester(true)}>
              <PlayCircle className="mr-1 size-4" /> Testar fluxo
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowHistory(true)}>
              <History className="mr-1 size-4" /> Histórico
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`/q/${data.quiz.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-1 size-4" /> Ver versão publicada
              </a>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              <Save className="mr-1 size-4" /> Salvar rascunho
            </Button>
            <Button size="sm" onClick={() => setConfirmPublish(true)} disabled={errors.length > 0}>
              <Rocket className="mr-1 size-4" /> Publicar alterações
            </Button>
          </div>
        </div>

        {/* Status de versões */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border bg-card p-3">
            <p className="text-sm font-semibold">
              <span className="mr-1">🟢</span> Quiz publicado — v{published?.version ?? "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {published ? "Está ativo e recebendo leads normalmente." : "Nenhuma versão do novo construtor publicada — o quiz atual continua ativo."}
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-3">
            <p className="text-sm font-semibold">
              <span className="mr-1">🟣</span> Rascunho — v{draft?.version}
            </p>
            <p className="text-xs text-muted-foreground">
              Você está editando o rascunho. As alterações serão aplicadas somente quando você publicar.
              {dirty && <span className="ml-1 font-medium text-amber-600">Alterações não salvas.</span>}
            </p>
          </div>
        </div>

        {issues.length > 0 && (
          <div className={cn("rounded-2xl border p-3 text-sm", errors.length ? "border-destructive/40 bg-destructive/5" : "border-amber-400/40 bg-amber-50/60")}>
            <p className="flex items-center gap-2 font-medium">
              {errors.length ? <AlertTriangle className="size-4 text-destructive" /> : <AlertTriangle className="size-4 text-amber-600" />}
              Fluxo possui {issues.length} problema(s){errors.length ? ` — ${errors.length} crítico(s) precisam ser corrigidos antes da publicação.` : "."}
            </p>
            <ul className="mt-2 space-y-0.5 text-xs">
              {issues.slice(0, 8).map((i, k) => (
                <li key={k} className={i.level === "error" ? "text-destructive" : "text-amber-700"}>
                  • {i.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Abas */}
        <div className="flex gap-1 rounded-xl border bg-card p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "builder" && (
          <FlowBuilder doc={doc} onChange={change} selectedId={selectedId} onSelect={setSelectedId} calendars={(calendars.data ?? []) as any} />
        )}

        {tab === "flow" && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <FlowCanvas doc={doc} onChange={change} selectedId={selectedId} onSelect={setSelectedId} />
            <BlockProperties
              doc={doc}
              selected={selected}
              calendars={(calendars.data ?? []) as any}
              patch={(id, p) => {
                const next: FlowDoc = JSON.parse(JSON.stringify(doc));
                for (const s of next.steps) {
                  const b = s.blocks.find((x) => x.id === id);
                  if (b) Object.assign(b, p);
                }
                change(next);
              }}
              update={(fn) => {
                const next: FlowDoc = JSON.parse(JSON.stringify(doc));
                fn(next);
                change(next);
              }}
            />
          </div>
        )}

        {tab === "design" && <DesignPanel doc={doc} onChange={change} />}

        {tab === "analytics" && <FormAnalyticsPanel formId={quizId} />}

        {tab === "leads" && <FormLeadsPanel formId={quizId} />}

        {tab === "settings" && <SettingsPanel doc={doc} onChange={change} calendars={(calendars.data ?? []) as any} slug={data.quiz.slug as string} quizId={quizId} />}
      </div>

      {/* Testador */}
      <Dialog open={tester} onOpenChange={setTester}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto p-0">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>Testar fluxo</DialogTitle>
            <DialogDescription>Simulação do rascunho. Nenhum lead é criado nesta simulação.</DialogDescription>
          </DialogHeader>
          <div className="p-4">
            <FlowRunner key={String(tester)} doc={doc} debug />
          </div>
        </DialogContent>
      </Dialog>

      {/* Publicação */}
      <Dialog open={confirmPublish} onOpenChange={setConfirmPublish}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publicar alterações</DialogTitle>
            <DialogDescription>
              Você está prestes a publicar uma nova versão do quiz. A versão atual será preservada no histórico.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmPublish(false)}>
              Cancelar
            </Button>
            <Button onClick={() => publishMutation.mutate()} disabled={publishMutation.isPending}>
              {publishMutation.isPending ? "Publicando…" : "Publicar agora"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Histórico */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Histórico de versões</DialogTitle>
            <DialogDescription>Restaure qualquer versão anterior para dentro do rascunho atual.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {(data.history as any[]).map((v) => (
              <div key={v.id} className="flex items-center justify-between rounded-xl border p-2 text-sm">
                <div>
                  <p className="font-medium">
                    v{v.version} · {v.status === "published" ? "publicada" : v.status === "draft" ? "rascunho" : "arquivada"}
                  </p>
                  <p className="text-xs text-muted-foreground">{new Date(v.published_at ?? v.created_at).toLocaleString("pt-BR")}</p>
                </div>
                {v.status !== "draft" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      const res = await restore({ data: { versionId: v.id, draftId: draft.id } });
                      setDoc(res.doc as unknown as FlowDoc);
                      setDirty(false);
                      setShowHistory(false);
                      toast.success(`Versão v${v.version} restaurada no rascunho`);
                    }}
                  >
                    Restaurar
                  </Button>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function DesignPanel({ doc, onChange }: { doc: FlowDoc; onChange: (d: FlowDoc) => void }) {
  const set = (patch: Partial<FlowDoc["design"]>) => onChange({ ...doc, design: { ...doc.design, ...patch } });
  const d = doc.design;
  return (
    <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      <div className="space-y-3 rounded-2xl border bg-card p-4">
        <div className="space-y-1">
          <Label className="text-xs">Logo (URL)</Label>
          <Input value={d.logoUrl ?? ""} onChange={(e) => set({ logoUrl: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {([
            ["primary", "Cor principal"],
            ["background", "Fundo"],
            ["surface", "Cartão"],
            ["text", "Texto"],
          ] as const).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <Label className="text-xs">{label}</Label>
              <div className="flex gap-1">
                <input type="color" value={d[key]} onChange={(e) => set({ [key]: e.target.value } as any)} className="h-9 w-10 rounded border" />
                <Input value={d[key]} onChange={(e) => set({ [key]: e.target.value } as any)} />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Tipografia</Label>
          <Input value={d.fontFamily} onChange={(e) => set({ fontFamily: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Bordas (px)</Label>
            <Input type="number" value={d.radius} onChange={(e) => set({ radius: Number(e.target.value) })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Espaçamento (px)</Label>
            <Input type="number" value={d.spacing} onChange={(e) => set({ spacing: Number(e.target.value) })} />
          </div>
        </div>
        {([
          ["showLogo", "Mostrar logo"],
          ["showProgress", "Mostrar progresso"],
          ["showBack", "Mostrar voltar"],
        ] as const).map(([key, label]) => (
          <label key={key} className="flex items-center justify-between rounded-lg border p-2 text-sm">
            {label}
            <Switch checked={d[key]} onCheckedChange={(v) => set({ [key]: v } as any)} />
          </label>
        ))}
        <Button variant="outline" size="sm" onClick={() => set({ ...DEFAULT_DESIGN })}>
          Restaurar padrão
        </Button>
      </div>
      <div className="overflow-hidden rounded-2xl border">
        <FlowRunner key={JSON.stringify(d)} doc={doc} />
      </div>
    </div>
  );
}

function SettingsPanel({
  doc,
  onChange,
  calendars,
  slug,
  quizId,
}: {
  doc: FlowDoc;
  onChange: (d: FlowDoc) => void;
  calendars: { id: string; name: string; slug: string }[];
  slug: string;
  quizId: string;
}) {
  const set = (patch: Partial<FlowDoc["settings"]>) => onChange({ ...doc, settings: { ...doc.settings, ...patch } });
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <QuizMetaCard quizId={quizId} />
      <div className="space-y-3 rounded-2xl border bg-card p-4">
        <h3 className="text-sm font-semibold">Agendamento</h3>
        <label className="flex items-center justify-between rounded-lg border p-2 text-sm">
          Liberar calendário por padrão
          <Switch checked={doc.settings.calendarByDefault} onCheckedChange={(v) => set({ calendarByDefault: v })} />
        </label>
        <p className="text-xs text-muted-foreground">
          Com esta opção desligada, o calendário só aparece nos caminhos em que você ativar "Exibir calendário neste caminho".
        </p>
        <div className="space-y-1">
          <Label className="text-xs">Agenda padrão</Label>
          <select
            value={doc.settings.calendarSlug ?? ""}
            onChange={(e) => set({ calendarSlug: e.target.value || null })}
            className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
          >
            <option value="">Selecione</option>
            {calendars.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border bg-card p-4">
        <h3 className="text-sm font-semibold">Mensagem final padrão</h3>
        <div className="space-y-1">
          <Label className="text-xs">Título</Label>
          <Input value={doc.settings.finalTitle} onChange={(e) => set({ finalTitle: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Texto</Label>
          <Textarea rows={4} value={doc.settings.finalText} onChange={(e) => set({ finalText: e.target.value })} />
        </div>
        <div className="rounded-lg border bg-muted/40 p-2 text-xs">
          <p className="flex items-center gap-1 font-medium">
            <CheckCircle2 className="size-3.5 text-emerald-600" /> URL pública
          </p>
          <code className="text-[11px]">/q/{slug}</code>
        </div>
      </div>
    </div>
  );
}

function QuizMetaCard({ quizId }: { quizId: string }) {
  const queryClient = useQueryClient();
  const fetchQuiz = useServerFn(getQuiz);
  const fetchSegments = useServerFn(listSegments);
  const saveMeta = useServerFn(updateQuizMeta);
  const changeStatus = useServerFn(setQuizStatus);

  const quiz = useQuery({ queryKey: ["quiz", quizId], queryFn: () => fetchQuiz({ data: { id: quizId } }) });

  const segments = useQuery({ queryKey: ["segments"], queryFn: () => fetchSegments() });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [segment, setSegment] = useState("");
  const [pixelMode, setPixelMode] = useState<"global" | "custom">("global");
  const [pixelId, setPixelId] = useState("");

  useEffect(() => {
    const q = quiz.data?.quiz as any;
    if (!q) return;
    setName(q.name ?? "");
    setDescription(q.description ?? "");
    setSegment(q.segment ?? "");
    setPixelMode(q.pixel_mode === "custom" ? "custom" : "global");
    setPixelId(q.pixel_id ?? "");
  }, [quiz.data]);

  const mutation = useMutation({
    mutationFn: () =>
      saveMeta({ data: { id: quizId, name, description: description || null, segment: segment || null, pixelMode, pixelId: pixelId || null } }),
    onSuccess: () => {
      toast.success("Configurações do quiz salvas");
      queryClient.invalidateQueries({ queryKey: ["quiz", quizId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const status = (quiz.data?.quiz as any)?.status as string | undefined;

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4 lg:col-span-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Informações do quiz</h3>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await changeStatus({ data: { id: quizId, status: status === "published" ? "draft" : "published" } });
            toast.success(status === "published" ? "Quiz despublicado" : "Quiz publicado");
            queryClient.invalidateQueries({ queryKey: ["quiz", quizId] });
          }}
        >
          {status === "published" ? "Despublicar quiz" : "Publicar quiz"}
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs">Nome</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Segmento</Label>
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value)}
            className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
          >
            <option value="">Sem segmento</option>
            {(segments.data ?? []).map((s: any) => (
              <option key={s.id} value={s.slug ?? s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Descrição</Label>
        <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs">Meta Pixel</Label>
          <select
            value={pixelMode}
            onChange={(e) => setPixelMode(e.target.value as "global" | "custom")}
            className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
          >
            <option value="global">Usar pixel global da conta</option>
            <option value="custom">Pixel específico deste funil</option>
          </select>
        </div>
        {pixelMode === "custom" && (
          <div className="space-y-1">
            <Label className="text-xs">ID do Pixel</Label>
            <Input value={pixelId} onChange={(e) => setPixelId(e.target.value)} placeholder="123456789012345" />
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">A URL pública do quiz não é alterada por aqui.</p>
      <Button size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
        Salvar informações
      </Button>
    </div>
  );
}
