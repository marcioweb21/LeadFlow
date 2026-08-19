import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, CheckCheck } from "lucide-react";
import { listMyNotifications, markNotificationRead, runNotificationScan } from "@/lib/notifications.functions";
import { PRIORITY_META, type NotifPriority } from "@/lib/notifications/catalog";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

type Notification = {
  id: string;
  type: string;
  category: string;
  priority: string;
  title: string;
  body: string | null;
  action_url: string | null;
  action_label: string | null;
  grouped_count: number;
  delivered_push: boolean;
  read_at: string | null;
  created_at: string;
};

const TABS = [
  { key: "all", label: "Todas" },
  { key: "unread", label: "Não lidas" },
  { key: "critical", label: "Críticas" },
  { key: "leads", label: "Leads" },
  { key: "tarefas", label: "Tarefas" },
  { key: "followup", label: "Follow-ups" },
  { key: "performance", label: "Performance" },
] as const;

function timeAgo(iso: string) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  return `há ${Math.floor(h / 24)}d`;
}

const SHOWN_KEY = "leadflow:push-shown";

function showBrowserPush(items: Notification[]) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (window.Notification.permission !== "granted") return;
  let shown: string[] = [];
  try {
    shown = JSON.parse(localStorage.getItem(SHOWN_KEY) ?? "[]");
  } catch {
    shown = [];
  }
  const pending = items.filter((n) => n.delivered_push && !n.read_at && !shown.includes(n.id)).slice(0, 3);
  for (const n of pending) {
    try {
      new window.Notification(n.title, { body: n.body ?? "", tag: n.id });
    } catch {
      /* push indisponível */
    }
  }
  if (pending.length) {
    localStorage.setItem(SHOWN_KEY, JSON.stringify([...shown, ...pending.map((n) => n.id)].slice(-200)));
  }
}

export function NotificationCenter() {
  const queryClient = useQueryClient();
  const list = useServerFn(listMyNotifications);
  const scan = useServerFn(runNotificationScan);
  const markRead = useServerFn(markNotificationRead);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("all");
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ["notifications", "center"],
    queryFn: () => list() as Promise<Notification[]>,
    refetchInterval: 60000,
    staleTime: 30000,
  });

  // Varredura periódica da operação (no máximo a cada 5 minutos por navegador).
  useEffect(() => {
    const key = "leadflow:last-scan";
    const run = () => {
      const last = Number(localStorage.getItem(key) ?? 0);
      if (Date.now() - last < 5 * 60000) return;
      localStorage.setItem(key, String(Date.now()));
      scan()
        .then(() => queryClient.invalidateQueries({ queryKey: ["notifications", "center"] }))
        .catch(() => null);
    };
    run();
    const timer = setInterval(run, 5 * 60000);
    return () => clearInterval(timer);
  }, [scan, queryClient]);

  useEffect(() => {
    if (data) showBrowserPush(data);
  }, [data]);

  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  const filtered = useMemo(() => {
    if (tab === "all") return items;
    if (tab === "unread") return items.filter((n) => !n.read_at);
    if (tab === "critical") return items.filter((n) => n.priority === "critical");
    return items.filter((n) => n.category === tab);
  }, [items, tab]);

  const readMutation = useMutation({
    mutationFn: (input: { id?: string; all?: boolean }) => markRead({ data: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications", "center"] }),
  });

  const requestPush = () => {
    if (typeof window !== "undefined" && "Notification" in window && window.Notification.permission === "default") {
      void window.Notification.requestPermission();
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) requestPush();
      }}
    >
      <PopoverTrigger asChild>
        <button className="relative rounded-md p-2 hover:bg-muted" aria-label="Notificações">
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,92vw)] p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <p className="text-sm font-semibold">Notificações</p>
          <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => readMutation.mutate({ all: true })}>
            <CheckCheck className="h-3.5 w-3.5" /> Marcar todas
          </Button>
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-border px-2 py-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "whitespace-nowrap rounded-full px-2.5 py-1 text-xs",
                tab === t.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <ScrollArea className="max-h-[26rem]">
          {filtered.length === 0 && <p className="px-4 py-8 text-center text-xs text-muted-foreground">Nada por aqui.</p>}
          <ul className="divide-y divide-border">
            {filtered.map((n) => {
              const meta = PRIORITY_META[(n.priority as NotifPriority) ?? "info"] ?? PRIORITY_META.info;
              return (
                <li key={n.id} className={cn("flex gap-3 px-3 py-3", !n.read_at && "bg-muted/40")}>
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", meta.dot)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold">{n.title}</p>
                      <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", meta.chip)}>{meta.label}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <span className="text-[11px] text-muted-foreground">{timeAgo(n.created_at)}</span>
                      {n.action_url && (
                        <Link
                          to={n.action_url}
                          onClick={() => {
                            readMutation.mutate({ id: n.id });
                            setOpen(false);
                          }}
                          className="text-[11px] font-medium text-primary hover:underline"
                        >
                          {n.action_label ?? "Abrir"}
                        </Link>
                      )}
                      {!n.read_at && (
                        <button
                          className="text-[11px] text-muted-foreground hover:underline"
                          onClick={() => readMutation.mutate({ id: n.id })}
                        >
                          Marcar como lida
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
