import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, CheckCheck, Clock, Loader2, Paperclip, Search, RefreshCw, Send, Trash2, UserPlus, X, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { DealValueField, DeleteLeadButton, TakeOverButton } from "@/components/lead-actions";
import { formatPhone, CONVERSATION_STATUS } from "@/lib/whatsapp/phone";
import {
  assignConversation,
  createLeadFromConversation,
  deleteConversation,
  getConversation,
  getWhatsappConnection,
  linkConversationLead,
  listConversations,
  listQuickReplies,
  markConversationRead,
  searchLeadsForLink,
  sendWhatsappMessage,
  setConversationStatus,
  syncWhatsappMessages,
} from "@/lib/whatsapp.functions";
import { listTeam } from "@/lib/settings.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/conversas")({
  validateSearch: (search: Record<string, unknown>) => ({ c: typeof search["c"] === "string" ? (search["c"] as string) : undefined }),
  head: () => ({
    meta: [
      { title: "Conversas WhatsApp — LeadFlow" },
      { name: "description", content: "Inbox de WhatsApp integrado ao CRM: converse com leads, envie arquivos e acompanhe o funil sem sair do LeadFlow." },
      { property: "og:title", content: "Conversas WhatsApp" },
      { property: "og:description", content: "Central de atendimento WhatsApp integrada ao pipeline comercial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: InboxPage,
});

const FILTERS = [
  { key: "todas", label: "Todas" },
  { key: "nao_lidas", label: "Não lidas" },
  { key: "minhas", label: "Minhas" },
  { key: "sem_responsavel", label: "Sem responsável" },
  { key: "aguardando_resposta", label: "Aguardando resposta" },
  { key: "conversando", label: "Conversando" },
  { key: "sem_resposta", label: "Sem resposta" },
  { key: "encerrada", label: "Encerradas" },
];

const time = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";

function InboxPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const fetchConnection = useServerFn(getWhatsappConnection);
  const fetchList = useServerFn(listConversations);
  const markRead = useServerFn(markConversationRead);

  const [filter, setFilter] = useState("todas");
  const [term, setTerm] = useState("");
  const selected = search.c ?? null;

  const connection = useQuery({
    queryKey: ["wa-connection"],
    queryFn: () => fetchConnection(),
    staleTime: 5 * 60_000,
  });
  const conversations = useQuery({
    queryKey: ["wa-conversations", filter, term],
    queryFn: () => fetchList({ data: { filter, search: term } }),
    // Realtime (whatsapp_messages/conversations) já invalida esta query.
    // Polling longo serve apenas como rede de segurança.
    refetchInterval: 120000,
  });

  useEffect(() => {
    const channel = supabase
      .channel("wa-inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_messages" }, () => {
        queryClient.invalidateQueries({ queryKey: ["wa-conversations"] });
        queryClient.invalidateQueries({ queryKey: ["wa-conversation"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_conversations" }, () => {
        queryClient.invalidateQueries({ queryKey: ["wa-conversations"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const select = (id: string) => {
    navigate({ to: "/conversas", search: { c: id } });
    markRead({ data: { id } }).then(() => queryClient.invalidateQueries({ queryKey: ["wa-conversations"] }));
  };

  const removeConversation = useServerFn(deleteConversation);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const askDelete = (id: string) => setPendingDelete(id);

  const confirmDelete = () => {
    if (!pendingDelete) return;
    setDeleting(true);
    removeConversation({ data: { id: pendingDelete } })
      .then(() => {
        toast.success("Conversa excluída");
        if (selected === pendingDelete) navigate({ to: "/conversas", search: { c: undefined } });
        queryClient.invalidateQueries({ queryKey: ["wa-conversations"] });
        setPendingDelete(null);
      })
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setDeleting(false));
  };

  const syncFn = useServerFn(syncWhatsappMessages);
  const syncMutation = useMutation({
    mutationFn: () => syncFn(),
    onSuccess: (r: { imported: number; conversations: number }) => {
      toast.success(
        r.imported ? `${r.imported} mensagens sincronizadas em ${r.conversations} conversas` : "Tudo já estava sincronizado",
      );
      queryClient.invalidateQueries({ queryKey: ["wa-conversations"] });
      queryClient.invalidateQueries({ queryKey: ["wa-conversation"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const disconnected = connection.data && connection.data.status !== "connected";


  return (
    <AppShell title="Conversas" subtitle="WhatsApp integrado ao CRM">
      {(!connection.data || disconnected) && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <span>{connection.data ? "Seu WhatsApp foi desconectado." : "Nenhum WhatsApp conectado."}</span>
          <Link to="/integracoes" className="ml-auto">
            <Button size="sm" variant="outline">
              {connection.data ? "Reconectar" : "Conectar WhatsApp"}
            </Button>
          </Link>
        </div>
      )}

      <div className="grid h-[calc(100vh-13rem)] grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)_320px]">
        <div className="card-soft flex min-h-0 flex-col p-3">
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar conversa" className="pl-8" />
          </div>
          <Button
            size="sm"
            variant="outline"
            className="mb-2 w-full"
            disabled={syncMutation.isPending || !connection.data}
            onClick={() => syncMutation.mutate()}
          >
            {syncMutation.isPending ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-3.5 w-3.5" />
            )}
            Sincronizar mensagens
          </Button>
          <div className="mb-2 flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                  filter === f.key ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {conversations.isLoading && <p className="p-3 text-sm text-muted-foreground">Carregando…</p>}
            {conversations.data?.length === 0 && (
              <p className="p-3 text-sm text-muted-foreground">Nenhuma conversa por aqui ainda.</p>
            )}
            {(conversations.data ?? []).map((c: any) => {
              const phone = formatPhone(c.whatsapp_contacts?.phone_normalized);
              const title = c.leads?.name ?? phone;
              const subtitle = c.leads ? phone : (c.whatsapp_contacts?.name ?? "Não vinculado a um lead");
              return (
                <div
                  key={c.id}
                  className={cn(
                    "group relative rounded-lg transition-colors",
                    selected === c.id ? "bg-muted" : "hover:bg-muted/60",
                  )}
                >
                  <button onClick={() => select(c.id)} className="flex w-full items-start gap-3 px-3 py-2.5 text-left">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                      {(c.leads?.name ?? c.whatsapp_contacts?.name ?? "#").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{title}</span>
                        <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{time(c.last_message_at)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{subtitle}</span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className="truncate text-xs text-muted-foreground">{c.last_message_preview ?? "Sem mensagens"}</span>
                        {c.unread_count > 0 && (
                          <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                            {c.unread_count}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 flex items-center gap-1.5">
                        <span className={cn("h-1.5 w-1.5 rounded-full", CONVERSATION_STATUS[c.status]?.dot ?? "bg-muted")} />
                        <span className="truncate text-[11px] text-muted-foreground">{CONVERSATION_STATUS[c.status]?.label ?? c.status}</span>
                      </span>
                    </span>
                  </button>
                  <button
                    aria-label="Excluir conversa"
                    onClick={() => askDelete(c.id)}
                    className="absolute bottom-2 right-2 hidden rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive group-hover:block"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}

          </div>
        </div>

        {selected ? (
          <ConversationView conversationId={selected} onDelete={() => askDelete(selected)} />
        ) : (
          <div className="card-soft flex items-center justify-center p-6 text-sm text-muted-foreground lg:col-span-2">
            Selecione uma conversa para começar.
          </div>
        )}
      </div>

      <Dialog open={Boolean(pendingDelete)} onOpenChange={(v) => !v && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir conversa</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Todo o histórico de mensagens desta conversa será removido do LeadFlow. O lead vinculado não é excluído.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>
              {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
              Excluir
            </Button>
          </div>
        </DialogContent>
      </Dialog>

    </AppShell>
  );
}

function ConversationView({ conversationId, onDelete }: { conversationId: string; onDelete: () => void }) {
  const queryClient = useQueryClient();
  const fetchConversation = useServerFn(getConversation);
  const send = useServerFn(sendWhatsappMessage);
  const fetchQuick = useServerFn(listQuickReplies);
  const setStatus = useServerFn(setConversationStatus);
  const assign = useServerFn(assignConversation);
  const fetchTeam = useServerFn(listTeam);

  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["wa-conversation", conversationId],
    queryFn: () => fetchConversation({ data: { id: conversationId } }),
    // Mensagens chegam por realtime; polling apenas como fallback espaçado.
    refetchInterval: 120000,
    retry: false,
  });

  const quick = useQuery({ queryKey: ["wa-quick"], queryFn: () => fetchQuick() });
  const team = useQuery({ queryKey: ["team"], queryFn: () => fetchTeam() });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.messages?.length]);

  if (error) {
    return (
      <div className="card-soft flex min-h-0 items-center justify-center p-6 text-sm text-muted-foreground">
        Esta conversa não está mais disponível. Selecione outra na lista.
      </div>
    );
  }

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["wa-conversation", conversationId] });
    queryClient.invalidateQueries({ queryKey: ["wa-conversations"] });
  };

  const sendMutation = useMutation({
    mutationFn: async () => {
      let media: { kind: "image" | "video" | "audio" | "document"; fileName: string; mimeType: string; base64: string } | undefined;
      if (file) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const mime = file.type || "application/octet-stream";
        const kind = mime.startsWith("image/")
          ? "image"
          : mime.startsWith("video/")
            ? "video"
            : mime.startsWith("audio/")
              ? "audio"
              : "document";
        media = { kind, fileName: file.name, mimeType: mime, base64 };
      }
      return send({ data: { conversationId, text: text.trim() || undefined, media } });
    },
    onSuccess: () => {
      setText("");
      setFile(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const quickSuggestions = useMemo(() => {
    if (!text.startsWith("/")) return [];
    return (quick.data ?? []).filter((q: any) => q.shortcut.startsWith(text.split(" ")[0]));
  }, [text, quick.data]);

  const applyQuick = (content: string) => {
    const lead = data?.lead;
    setText(
      content
        .replace(/{{\s*nome\s*}}/g, lead?.name?.split(" ")[0] ?? "")
        .replace(/{{\s*empresa\s*}}/g, lead?.company ?? "")
        .replace(/{{\s*servico\s*}}/g, lead?.source ?? "")
        .replace(/{{\s*data_reuniao\s*}}/g, lead?.meeting_at ? new Date(lead.meeting_at).toLocaleDateString("pt-BR") : "")
        .replace(/{{\s*hora_reuniao\s*}}/g, lead?.meeting_at ? time(lead.meeting_at) : ""),
    );
  };

  if (isLoading || !data) {
    return <div className="card-soft flex items-center justify-center p-6 text-sm text-muted-foreground">Carregando conversa…</div>;
  }

  const contact = (data.conversation as any).whatsapp_contacts;

  return (
    <>
      <div className="card-soft flex min-h-0 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {data.lead?.name ?? formatPhone(contact?.phone_normalized)}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {data.lead ? formatPhone(contact?.phone_normalized) : (contact?.name ?? "Não vinculado a um lead")}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Select
              value={(data.conversation as any).assigned_to ?? "none"}
              onValueChange={(v) =>
                assign({ data: { id: conversationId, userId: v === "none" ? null : v } }).then(invalidate)
              }
            >
              <SelectTrigger className="h-8 w-[160px]">
                <SelectValue placeholder="Responsável" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem responsável</SelectItem>
                {(team.data?.members ?? []).map((m: any) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.full_name ?? m.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={(data.conversation as any).status}
              onValueChange={(v) => setStatus({ data: { id: conversationId, status: v } }).then(invalidate)}
            >
              <SelectTrigger className="h-8 w-[190px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(CONVERSATION_STATUS).map(([key, v]) => (
                  <SelectItem key={key} value={key}>
                    {v.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="icon" variant="ghost" onClick={onDelete} aria-label="Excluir conversa" className="text-muted-foreground hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {data.messages.map((m: any) => (
            <div key={m.id} className={cn("flex", m.direction === "outgoing" ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[75%] rounded-2xl px-3 py-2 text-sm",
                  m.direction === "outgoing" ? "bg-primary text-primary-foreground" : "bg-muted",
                )}
              >
                <MessageBody message={m} />
                <p className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
                  {time(m.sent_at)}
                  {m.direction === "outgoing" &&
                    (m.status === "read" ? (
                      <CheckCheck className="h-3 w-3" />
                    ) : m.status === "delivered" ? (
                      <CheckCheck className="h-3 w-3 opacity-60" />
                    ) : m.status === "failed" ? (
                      <X className="h-3 w-3" />
                    ) : (
                      <Check className="h-3 w-3" />
                    ))}
                </p>
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {quickSuggestions.length > 0 && (
          <div className="border-t border-border px-4 py-2">
            {quickSuggestions.map((q: any) => (
              <button
                key={q.id}
                onClick={() => applyQuick(q.content)}
                className="block w-full truncate rounded-md px-2 py-1 text-left text-xs hover:bg-muted"
              >
                <span className="font-medium">{q.shortcut}</span> — {q.title}
              </button>
            ))}
          </div>
        )}

        {file && (
          <div className="flex items-center gap-2 border-t border-border px-4 py-2 text-xs">
            <Paperclip className="h-3.5 w-3.5" />
            <span className="truncate">{file.name}</span>
            <span className="text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</span>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setFile(null)}>
              Cancelar
            </Button>
          </div>
        )}

        <div className="flex items-end gap-2 border-t border-border p-3">
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Button size="icon" variant="ghost" onClick={() => fileRef.current?.click()} aria-label="Anexar arquivo">
            <Paperclip className="h-4 w-4" />
          </Button>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (text.trim() || file) sendMutation.mutate();
              }
            }}
            placeholder="Digite uma mensagem…  (use / para respostas rápidas)"
            className="max-h-28 min-h-10 resize-none"
          />
          <Button
            size="icon"
            disabled={sendMutation.isPending || (!text.trim() && !file)}
            onClick={() => sendMutation.mutate()}
            aria-label="Enviar"
          >
            {sendMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <LeadPanel conversationId={conversationId} lead={data.lead} contact={contact} onChanged={invalidate} />
    </>
  );
}

function LeadPanel({
  conversationId,
  lead,
  contact,
  onChanged,
}: {
  conversationId: string;
  lead: any;
  contact: any;
  onChanged: () => void;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  if (!lead) {
    return (
      <div className="card-soft space-y-3 p-4">
        <p className="text-sm font-semibold">Contato não identificado</p>
        <p className="text-xs text-muted-foreground">{formatPhone(contact?.phone_normalized)}</p>
        <Button size="sm" className="w-full" onClick={() => setCreateOpen(true)}>
          <UserPlus className="mr-2 h-4 w-4" /> Criar lead
        </Button>
        <Button size="sm" variant="outline" className="w-full" onClick={() => setLinkOpen(true)}>
          Vincular a lead existente
        </Button>
        <LinkLeadDialog open={linkOpen} onOpenChange={setLinkOpen} conversationId={conversationId} onDone={onChanged} />
        <CreateLeadDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          conversationId={conversationId}
          defaultName={contact?.name ?? ""}
          onDone={onChanged}
        />
      </div>
    );
  }

  return (
    <div className="card-soft space-y-3 overflow-y-auto p-4">
      <div>
        <p className="text-sm font-semibold">{lead.name}</p>
        <p className="text-xs text-muted-foreground">{lead.company ?? "Sem empresa"}</p>
      </div>
      <dl className="space-y-2 text-xs">
        <Row label="WhatsApp" value={formatPhone(contact?.phone_normalized)} />
        <Row label="Etapa" value={lead.stage?.name ?? "—"} />
        <Row label="Score" value={String(lead.score ?? "—")} />
        <Row label="Classificação" value={lead.classification ?? "—"} />
        <Row label="Origem" value={lead.source ?? "—"} />
        <Row
          label="Reunião"
          value={lead.meeting_at ? new Date(lead.meeting_at).toLocaleString("pt-BR") : "Não agendada"}
        />
        <Row label="Próxima ação" value={lead.next_action ?? "—"} />
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Valor</dt>
          <DealValueField leadId={lead.id} value={lead.deal_value} className="text-xs" />
        </div>
      </dl>
      <div className="space-y-2 pt-1">
        <TakeOverButton leadId={lead.id} className="w-full" />
        <Link to="/leads" search={{ lead: lead.id } as never}>
          <Button size="sm" variant="outline" className="w-full">
            Abrir lead
          </Button>
        </Link>
        <Link to="/agendamentos">
          <Button size="sm" variant="outline" className="w-full">
            <Clock className="mr-2 h-4 w-4" /> Agendar reunião
          </Button>
        </Link>
        <Button size="sm" variant="ghost" className="w-full" onClick={() => setLinkOpen(true)}>
          Vincular a outro lead
        </Button>
        <DeleteLeadButton leadId={lead.id} leadName={lead.name} variant="button" className="w-full" onDeleted={onChanged} />
      </div>
      <LinkLeadDialog open={linkOpen} onOpenChange={setLinkOpen} conversationId={conversationId} onDone={onChanged} />
    </div>
  );
}

function MessageBody({ message }: { message: any }) {
  const mime: string = message.mime_type ?? "";
  const url: string | null = message.media_url ?? null;
  const type: string = message.message_type ?? "text";
  const kind =
    type === "image" || type === "video" || type === "audio" || type === "document"
      ? type
      : mime.startsWith("image/")
        ? "image"
        : mime.startsWith("video/")
          ? "video"
          : mime.startsWith("audio/")
            ? "audio"
            : url
              ? "document"
              : type;

  const text: string | null = typeof message.content === "string" && message.content.trim() ? message.content : null;

  return (
    <>
      {url && kind === "image" && (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={message.file_name ?? "Imagem"} className="mb-1 max-h-64 rounded-lg" />
        </a>
      )}
      {url && kind === "video" && <video src={url} controls className="mb-1 max-h-64 rounded-lg" />}
      {url && kind === "audio" && <audio src={url} controls className="mb-1 w-56" />}
      {url && kind === "document" && (
        <a href={url} target="_blank" rel="noreferrer" className="mb-1 flex items-center gap-2 underline">
          📄 {message.file_name ?? "Documento"}
        </a>
      )}
      {!url && (kind === "image" || kind === "video" || kind === "audio" || kind === "document") && (
        <p className="mb-1 text-xs italic opacity-80">Anexo indisponível para visualização</p>
      )}
      {text && <p className="whitespace-pre-wrap break-words">{text}</p>}
      {!text && !url && (
        <p className="text-xs italic opacity-70">
          {kind === "location" ? "Localização recebida" : kind === "contact" ? "Contato recebido" : "Mensagem sem conteúdo de texto"}
        </p>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function LinkLeadDialog({
  open,
  onOpenChange,
  conversationId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  conversationId: string;
  onDone: () => void;
}) {
  const searchLeads = useServerFn(searchLeadsForLink);
  const link = useServerFn(linkConversationLead);
  const [term, setTerm] = useState("");
  const { data } = useQuery({
    queryKey: ["wa-lead-search", term],
    queryFn: () => searchLeads({ data: { term } }),
    enabled: open,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Vincular conversa ao lead</DialogTitle>
        </DialogHeader>
        <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar por nome, telefone ou empresa" />
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {(data ?? []).map((l: any) => (
            <li key={l.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{l.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {l.company ?? "—"} · {l.whatsapp ?? "sem telefone"}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() =>
                  link({ data: { conversationId, leadId: l.id } })
                    .then(() => {
                      toast.success("Conversa vinculada");
                      onOpenChange(false);
                      onDone();
                    })
                    .catch((e: Error) => toast.error(e.message))
                }
              >
                Vincular
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function CreateLeadDialog({
  open,
  onOpenChange,
  conversationId,
  defaultName,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  conversationId: string;
  defaultName: string;
  onDone: () => void;
}) {
  const create = useServerFn(createLeadFromConversation);
  const [name, setName] = useState(defaultName);
  const [company, setCompany] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Criar lead a partir da conversa</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Empresa</Label>
            <Input value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">Pipeline comercial · etapa Entrada · origem WhatsApp.</p>
          <Button
            className="w-full"
            disabled={name.trim().length < 2}
            onClick={() =>
              create({ data: { conversationId, name: name.trim(), company: company.trim() || undefined } })
                .then(() => {
                  toast.success("Lead criado e vinculado");
                  onOpenChange(false);
                  onDone();
                })
                .catch((e: Error) => toast.error(e.message))
            }
          >
            Criar lead
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
