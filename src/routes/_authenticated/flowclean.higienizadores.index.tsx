import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  CalendarDays,
  ClipboardList,
  History,
  KeyRound,
  Link2,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Power,
  Search,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import {
  fcListCleanerInvites,
  fcListCleaners,
  fcRevokeCleanerInvite,
  fcSetCleanerStatus,
} from "@/lib/flowclean.functions";
import { FcShell } from "@/components/flowclean/shell";
import { EmptyBox, ErrorBlock, LoadingBlock, PersonAvatar } from "@/components/flowclean/ui";
import { fcSessionQuery } from "@/lib/flowclean/queries";
import {
  CleanerDialog,
  DeleteCleanerDialog,
  GrantAccessDialog,
  type CleanerFormData,
} from "@/components/flowclean/cleaner-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/flowclean/higienizadores/")({
  component: CleanersPage,
});

type Cleaner = CleanerFormData & {
  done_count: number;
  pending_count: number;
  overdue_count: number;
};

function CleanersPage() {
  const queryClient = useQueryClient();
  const setStatus = useServerFn(fcSetCleanerStatus);
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("active");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Cleaner | "new" | null>(null);
  const [granting, setGranting] = useState<Cleaner | null>(null);
  const [deleting, setDeleting] = useState<Cleaner | null>(null);
  const { data: session } = useQuery(fcSessionQuery);
  const isAdmin = session?.role === "admin";

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["fc", "cleaners", "all"],
    queryFn: () => fcListCleaners({ data: { includeInactive: true } }),
  });

  const revokeInvite = useServerFn(fcRevokeCleanerInvite);
  const invites = useQuery({
    queryKey: ["fc", "cleaner-invites"],
    queryFn: () => fcListCleanerInvites(),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => revokeInvite({ data: { id } }),
    onSuccess: async () => {
      toast.success("Convite cancelado");
      await queryClient.invalidateQueries({ queryKey: ["fc", "cleaner-invites"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: (c: Cleaner) =>
      setStatus({ data: { id: c.id, status: c.status === "active" ? "inactive" : "active" } }),
    onSuccess: async (_r, c) => {
      toast.success(c.status === "active" ? "Profissional desativado" : "Profissional ativado");
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cleaners = useMemo(() => {
    const s = search.trim().toLowerCase();
    return ((data ?? []) as Cleaner[]).filter(
      (c) =>
        (filter === "all" || c.status === filter) &&
        (!s ||
          c.full_name.toLowerCase().includes(s) ||
          (c.email ?? "").includes(s) ||
          (c.service_region ?? "").toLowerCase().includes(s) ||
          (c.phone ?? "").includes(s)),
    );
  }, [data, filter, search]);

  return (
    <FcShell
      title="Higienizadores"
      subtitle="Profissionais que executam os serviços"
      actions={
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus className="mr-1.5 h-4 w-4" /> Adicionar higienizador
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <TabsList>
              <TabsTrigger value="active">Ativos</TabsTrigger>
              <TabsTrigger value="inactive">Inativos</TabsTrigger>
              <TabsTrigger value="all">Todos</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar profissional"
              className="pl-9"
            />
          </div>
        </div>

        {(invites.data ?? []).length > 0 && (
          <div className="card-soft space-y-2 p-4">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Link2 className="h-4 w-4 text-primary" /> Convites aguardando cadastro
            </p>
            <ul className="divide-y divide-border">
              {(invites.data ?? []).map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{i.label || "Convite sem nome"}</p>
                    <p className="text-xs text-muted-foreground">
                      Válido até {new Date(i.expires_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(i.id)}
                  >
                    <X className="mr-1 h-4 w-4" /> Cancelar
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isLoading ? (
          <LoadingBlock />
        ) : error ? (
          <ErrorBlock error={error} onRetry={() => void refetch()} />
        ) : cleaners.length === 0 ? (
          <EmptyBox
            icon={Sparkles}
            title={
              (data ?? []).length === 0
                ? "Nenhum higienizador cadastrado"
                : "Nenhum profissional neste filtro"
            }
            text={
              (data ?? []).length === 0 ? "Cadastre a equipe para atribuir os serviços." : undefined
            }
            action={
              (data ?? []).length === 0 && (
                <Button size="sm" onClick={() => setEditing("new")}>
                  <Plus className="mr-1.5 h-4 w-4" /> Adicionar higienizador
                </Button>
              )
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cleaners.map((c) => (
              <div
                key={c.id}
                className={cn(
                  "card-soft flex flex-col p-4",
                  c.status === "inactive" && "opacity-70",
                )}
              >
                <div className="flex items-start gap-3">
                  <PersonAvatar
                    name={c.full_name}
                    url={c.photo_url}
                    className="h-14 w-14 text-base"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/flowclean/higienizadores/$cleanerId"
                      params={{ cleanerId: c.id }}
                      className="block truncate font-semibold hover:underline"
                    >
                      {c.full_name}
                    </Link>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium",
                          c.status === "active"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {c.status === "active" ? "Ativo" : "Inativo"}
                      </span>
                      {c.has_access && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                          Com acesso
                        </span>
                      )}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Ações">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem asChild>
                        <Link
                          to="/flowclean/higienizadores/$cleanerId"
                          params={{ cleanerId: c.id }}
                        >
                          <UserRound className="mr-2 h-4 w-4" /> Ver perfil
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setEditing(c)}>
                        <Pencil className="mr-2 h-4 w-4" /> Editar cadastro
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link
                          to="/flowclean/higienizadores/$cleanerId"
                          params={{ cleanerId: c.id }}
                          hash="agenda"
                        >
                          <CalendarDays className="mr-2 h-4 w-4" /> Consultar agenda
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link
                          to="/flowclean/higienizadores/$cleanerId"
                          params={{ cleanerId: c.id }}
                          hash="historico"
                        >
                          <History className="mr-2 h-4 w-4" /> Histórico de atendimentos
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/flowclean/servicos" search={{ cleanerId: c.id }}>
                          <ClipboardList className="mr-2 h-4 w-4" /> Serviços atribuídos
                        </Link>
                      </DropdownMenuItem>
                      {!c.has_access && (
                        <DropdownMenuItem onSelect={() => setGranting(c)}>
                          <KeyRound className="mr-2 h-4 w-4" /> Liberar acesso
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => toggle.mutate(c)}>
                        <Power className="mr-2 h-4 w-4" />{" "}
                        {c.status === "active" ? "Desativar" : "Ativar"}
                      </DropdownMenuItem>
                      {isAdmin && (
                        <DropdownMenuItem
                          onSelect={() => setDeleting(c)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" /> Excluir cadastro
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" /> {c.phone || "—"}
                  </p>
                  <p className="flex items-center gap-1.5 truncate">
                    <Mail className="h-3.5 w-3.5 shrink-0" />{" "}
                    <span className="truncate">{c.email || "—"}</span>
                  </p>
                  <p className="flex items-center gap-1.5 truncate">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />{" "}
                    <span className="truncate">{c.service_region || "Região não informada"}</span>
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3 text-center">
                  <div>
                    <p className="text-lg font-semibold tabular-nums">{c.done_count}</p>
                    <p className="text-[11px] text-muted-foreground">Realizados</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold tabular-nums">
                      {c.pending_count}
                      {c.overdue_count > 0 && (
                        <span className="ml-1 text-xs font-medium text-red-600">
                          ({c.overdue_count} em atraso)
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Pendentes</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <CleanerDialog
          cleaner={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteCleanerDialog
          cleaner={deleting}
          serviceCount={deleting.done_count + deleting.pending_count}
          onClose={() => setDeleting(null)}
        />
      )}
      {granting && (
        <GrantAccessDialog
          cleanerId={granting.id}
          defaultEmail={granting.email}
          onClose={() => setGranting(null)}
        />
      )}
    </FcShell>
  );
}
