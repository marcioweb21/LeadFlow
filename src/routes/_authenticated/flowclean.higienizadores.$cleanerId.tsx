import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Eye,
  History,
  KeyRound,
  Mail,
  MapPin,
  PauseCircle,
  Pencil,
  Phone,
  PlayCircle,
  Power,
  Trash2,
} from "lucide-react";
import { fcCleanerProfile, fcSetCleanerStatus } from "@/lib/flowclean.functions";
import {
  ALL_STATUSES,
  STATUS_META,
  formatBRL,
  formatCpf,
  formatDate,
  formatTimeRange,
  type ServiceStatus,
} from "@/lib/flowclean/shared";
import { FcShell } from "@/components/flowclean/shell";
import {
  EmptyBox,
  ErrorBlock,
  FcStat,
  LoadingBlock,
  PersonAvatar,
  StatusBadge,
} from "@/components/flowclean/ui";
import {
  CleanerDialog,
  DeleteCleanerDialog,
  GrantAccessDialog,
} from "@/components/flowclean/cleaner-form";
import { fcSessionQuery } from "@/lib/flowclean/queries";
import { ServiceCard } from "@/components/flowclean/service-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/flowclean/higienizadores/$cleanerId")({
  component: CleanerProfilePage,
});

function CleanerProfilePage() {
  const { cleanerId } = Route.useParams();
  const hash = useRouterState({ select: (s) => s.location.hash });
  const queryClient = useQueryClient();
  const setStatus = useServerFn(fcSetCleanerStatus);
  const [editing, setEditing] = useState(false);
  const [granting, setGranting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  const { data: session } = useQuery(fcSessionQuery);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["fc", "cleaner", cleanerId],
    queryFn: () => fcCleanerProfile({ data: { id: cleanerId } }),
  });

  useEffect(() => {
    if (data && hash)
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [data, hash]);

  const toggle = useMutation({
    mutationFn: () =>
      setStatus({
        data: { id: cleanerId, status: data?.cleaner.status === "active" ? "inactive" : "active" },
      }),
    onSuccess: async () => {
      toast.success("Status do profissional atualizado");
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <FcShell title="Perfil do higienizador" subtitle={data?.cleaner.full_name}>
      <div className="mb-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/flowclean/higienizadores">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Higienizadores
          </Link>
        </Button>
      </div>
      {isLoading ? (
        <LoadingBlock />
      ) : error || !data ? (
        <ErrorBlock error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-6">
          {/* Cabeçalho */}
          <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-600 to-indigo-700 p-5 text-white shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="relative w-fit">
                <PersonAvatar
                  name={data.cleaner.full_name}
                  url={data.cleaner.photo_url}
                  className="h-20 w-20 text-xl ring-4 ring-white/80"
                />
                <span
                  className={cn(
                    "absolute bottom-1 right-1 h-4 w-4 rounded-full ring-2 ring-white",
                    data.cleaner.status === "active" ? "bg-emerald-400" : "bg-slate-400",
                  )}
                />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-2xl font-bold">{data.cleaner.full_name}</h2>
                <div className="mt-1.5 flex flex-col gap-1 text-sm text-white/90 sm:flex-row sm:flex-wrap sm:gap-x-4">
                  <span className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" /> {data.cleaner.phone || "Sem telefone"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> {data.cleaner.email || "Sem e-mail"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />{" "}
                    {data.cleaner.service_region || "Região não informada"}
                  </span>
                </div>
                {(data.cleaner.cpf || data.cleaner.mei) && (
                  <p className="mt-1 text-xs text-white/80">
                    {data.cleaner.cpf ? `CPF ${formatCpf(data.cleaner.cpf)}` : ""}
                    {data.cleaner.cpf && data.cleaner.mei ? " · " : ""}
                    {data.cleaner.mei ? `MEI ${data.cleaner.mei}` : ""}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-medium">
                    {data.cleaner.status === "active" ? "Ativo" : "Inativo"}
                  </span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-medium">
                    {data.cleaner.has_access ? "Com acesso ao app" : "Sem acesso ao app"}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  <Pencil className="mr-1.5 h-4 w-4" /> Editar perfil
                </Button>
                {!data.cleaner.has_access && (
                  <Button variant="secondary" size="sm" onClick={() => setGranting(true)}>
                    <KeyRound className="mr-1.5 h-4 w-4" /> Liberar acesso
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-white hover:bg-white/15 hover:text-white"
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate()}
                >
                  <Power className="mr-1.5 h-4 w-4" />{" "}
                  {data.cleaner.status === "active" ? "Desativar" : "Ativar"}
                </Button>
                {session?.role === "admin" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-white hover:bg-red-500/30 hover:text-white"
                    onClick={() => setDeleting(true)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" /> Excluir cadastro
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Indicadores */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <FcStat icon={ClipboardList} label="Total de serviços" value={data.stats.total} />
            <FcStat
              icon={CalendarClock}
              label="Agendados"
              value={data.stats.scheduled}
              tone="sky"
            />
            <FcStat
              icon={PlayCircle}
              label="Em andamento"
              value={data.stats.in_progress}
              tone="amber"
            />
            <FcStat
              icon={CheckCircle2}
              label="Finalizados"
              value={data.stats.finished}
              tone="emerald"
            />
            <FcStat icon={PauseCircle} label="Adiados" value={data.stats.postponed} tone="violet" />
            <FcStat icon={AlertTriangle} label="Em atraso" value={data.stats.overdue} tone="red" />
          </div>

          {data.cleaner.notes && (
            <div className="card-soft p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Observações internas
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{data.cleaner.notes}</p>
            </div>
          )}

          <Agenda services={data.services} />
          <HistoryTable services={data.services} />
        </div>
      )}

      {editing && data && (
        <CleanerDialog cleaner={data.cleaner} onClose={() => setEditing(false)} />
      )}
      {deleting && data && (
        <DeleteCleanerDialog
          cleaner={data.cleaner}
          serviceCount={data.stats.total}
          onClose={() => setDeleting(false)}
          onDeleted={() => void navigate({ to: "/flowclean/higienizadores" })}
        />
      )}
      {granting && data && (
        <GrantAccessDialog
          cleanerId={cleanerId}
          defaultEmail={data.cleaner.email}
          onClose={() => setGranting(false)}
        />
      )}
    </FcShell>
  );
}

type ProfileService = {
  id: string;
  service_type_name: string;
  service_type_id: string | null;
  address: string;
  scheduled_start: string;
  scheduled_end: string;
  effective_status: ServiceStatus;
  price: number | null;
  customer: { name: string } | null;
  progress?: { done: number; total: number } | undefined;
};

function Agenda({ services }: { services: ProfileService[] }) {
  const upcoming = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return services
      .filter(
        (s) =>
          s.effective_status !== "finished" &&
          (s.effective_status === "overdue" || new Date(s.scheduled_end) >= startOfToday),
      )
      .sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start))
      .slice(0, 20);
  }, [services]);

  return (
    <section id="agenda" className="scroll-mt-4 space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <CalendarDays className="h-4 w-4 text-primary" /> Agenda do profissional
      </h3>
      {upcoming.length === 0 ? (
        <EmptyBox icon={CalendarDays} title="Nenhum serviço pendente atribuído" />
      ) : (
        <div className="grid gap-2.5 lg:grid-cols-2">
          {upcoming.map((s) => (
            <ServiceCard
              key={s.id}
              service={s}
              to="/flowclean/servicos/$serviceId"
              showDate
              showCleaner={false}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function HistoryTable({ services }: { services: ProfileService[] }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState<ServiceStatus | "all">("all");
  const [type, setType] = useState("all");

  const types = useMemo(
    () =>
      Array.from(
        new Map(services.map((s) => [s.service_type_name, s.service_type_name])).values(),
      ).sort(),
    [services],
  );

  const rows = useMemo(() => {
    const fromTs = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const toTs = to ? new Date(`${to}T23:59:59`).getTime() : null;
    return services
      .filter((s) => {
        const t = new Date(s.scheduled_start).getTime();
        return (
          (fromTs === null || t >= fromTs) &&
          (toTs === null || t <= toTs) &&
          (status === "all" || s.effective_status === status) &&
          (type === "all" || s.service_type_name === type)
        );
      })
      .sort((a, b) => b.scheduled_start.localeCompare(a.scheduled_start));
  }, [services, from, to, status, type]);

  return (
    <section id="historico" className="scroll-mt-4 space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <History className="h-4 w-4 text-primary" /> Histórico de atendimentos
      </h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label className="text-xs">De</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Até</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {ALL_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_META[s].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Tipo de serviço</Label>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {types.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyBox
          icon={History}
          title="Nenhum atendimento encontrado"
          text="Ajuste os filtros para ver outros períodos."
        />
      ) : (
        <div className="card-soft overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Tipo de serviço</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(s.scheduled_start)}
                    <span className="block text-xs text-muted-foreground">
                      {formatTimeRange(s.scheduled_start, s.scheduled_end)}
                    </span>
                  </TableCell>
                  <TableCell>{s.customer?.name ?? "—"}</TableCell>
                  <TableCell>{s.service_type_name}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {formatBRL(s.price)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.effective_status} />
                  </TableCell>
                  <TableCell>
                    <Button
                      asChild
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label="Ver detalhes"
                    >
                      <Link to="/flowclean/servicos/$serviceId" params={{ serviceId: s.id }}>
                        <Eye className="h-4 w-4" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
