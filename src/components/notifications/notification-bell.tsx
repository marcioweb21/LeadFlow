import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bell,
  BellOff,
  CheckCheck,
  Contact,
  CalendarDays,
  CheckSquare,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  listNotificationFeed,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications.functions";
import { usePushNotifications } from "@/lib/notifications/use-push";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

type FeedFilter = "all" | "unread" | "leads" | "tasks" | "meetings" | "system";

const FILTERS: { key: FeedFilter; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "unread", label: "Não lidas" },
  { key: "leads", label: "Leads" },
  { key: "tasks", label: "Tarefas" },
  { key: "meetings", label: "Reuniões" },
  { key: "system", label: "Sistema" },
];

const CATEGORY_ICON: Record<string, typeof Bell> = {
  leads: Contact,
  tasks: CheckSquare,
  meetings: CalendarDays,
  followup: CheckSquare,
  system: AlertTriangle,
};

function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "ontem" : `há ${days} dias`;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [userId, setUserId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const push = usePushNotifications();

  const feedFn = useServerFn(listNotificationFeed);
  const readFn = useServerFn(markNotificationRead);
  const readAllFn = useServerFn(markAllNotificationsRead);

  const { data, isLoading } = useQuery({
    queryKey: ["notifications", filter],
    queryFn: () => feedFn({ data: { filter, limit: 30 } }),
    staleTime: 15_000,
  });

  useEffect(() => {
    void supabase.auth.getSession().then(({ data: session }) => setUserId(session.session?.user.id ?? null));
  }, []);

  // Tempo real: novas notificações e leitura chegam sem refresh.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  const unread = data?.unread ?? 0;
  const badge = useMemo(() => (unread > 99 ? "99+" : String(unread)), [unread]);
  const items = data?.items ?? [];

  const openItem = async (item: { id: string; action_url: string | null; read_at: string | null }) => {
    setOpen(false);
    if (!item.read_at) {
      await readFn({ data: { id: item.id } });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }
    if (item.action_url) void navigate({ to: item.action_url });
  };

  const markAll = async () => {
    await readAllFn({});
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const activate = async () => {
    const result = await push.enable();
    if (result.ok) toast.success("Notificações ativadas neste dispositivo");
    else toast.error(result.reason ?? "Não foi possível ativar");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Notificações"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
              {badge}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">Notificações</p>
          <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => void markAll()} disabled={unread === 0}>
            <CheckCheck className="h-3.5 w-3.5" /> Marcar todas
          </Button>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-border px-3 py-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs transition-colors",
                filter === f.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {push.supported && push.permission !== "granted" && (
          <div className="border-b border-border bg-muted/40 px-4 py-3">
            {push.permission === "denied" ? (
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <BellOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Notificações bloqueadas pelo navegador. Libere nas permissões do site para voltar a receber.
              </p>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  Ative as notificações para não perder novos leads, tarefas e atividades importantes.
                </p>
                <Button size="sm" className="mt-2 h-7 text-xs" onClick={() => void activate()} disabled={push.busy}>
                  {push.busy && <Loader2 className="mr-1 h-3 w-3 animate-spin" />} Ativar notificações
                </Button>
              </>
            )}
          </div>
        )}

        <ScrollArea className="max-h-[60vh]">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nada por aqui ainda.</p>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((item: any) => {
                const Icon = CATEGORY_ICON[item.category] ?? Bell;
                const unreadItem = !item.read_at;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => void openItem(item)}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60",
                        unreadItem && "bg-primary/5",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                          item.priority === "urgent" || item.priority === "high"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className={cn("truncate text-sm", unreadItem ? "font-semibold" : "font-medium")}>
                            {item.title}
                          </span>
                          {unreadItem && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                        </span>
                        {item.body && <span className="mt-0.5 block line-clamp-2 text-xs text-muted-foreground">{item.body}</span>}
                        <span className="mt-1 block text-[11px] text-muted-foreground">{timeAgo(item.created_at)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
