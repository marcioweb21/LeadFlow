import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  CalendarPlus,
  Loader2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UsersRound,
} from "lucide-react";
import { fcDeleteCustomer, fcListCustomers, fcSaveCustomer } from "@/lib/flowclean.functions";
import { extractUrl, formatDate, formatPhoneBR, isGoogleMapsLink } from "@/lib/flowclean/shared";
import { FcShell } from "@/components/flowclean/shell";
import { EmptyBox, ErrorBlock, LoadingBlock, mapsUrl } from "@/components/flowclean/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/flowclean/clientes")({
  component: CustomersPage,
});

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  maps_url: string | null;
  service_count: number;
  last_service_at: string | null;
};

function CustomersPage() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const queryClient = useQueryClient();
  const remove = useServerFn(fcDeleteCustomer);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["fc", "customers", debounced],
    queryFn: () => fcListCustomers({ data: debounced ? { search: debounced } : {} }),
  });

  const del = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async () => {
      toast.success("Cliente excluído");
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ["fc", "customers"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const customers = (data ?? []) as Customer[];

  return (
    <FcShell
      title="Clientes"
      subtitle="Clientes atendidos pela sua empresa"
      actions={
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus className="mr-1.5 h-4 w-4" /> Novo cliente
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, telefone ou e-mail"
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <LoadingBlock />
        ) : error ? (
          <ErrorBlock error={error} onRetry={() => void refetch()} />
        ) : customers.length === 0 ? (
          <EmptyBox
            icon={UsersRound}
            title={debounced ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
            text={
              debounced
                ? "Tente outro termo de busca."
                : "Cadastre clientes aqui ou diretamente ao agendar um serviço."
            }
            action={
              !debounced && (
                <Button size="sm" onClick={() => setEditing("new")}>
                  <Plus className="mr-1.5 h-4 w-4" /> Novo cliente
                </Button>
              )
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {customers.map((c) => (
              <div key={c.id} className="card-soft flex flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.service_count} {c.service_count === 1 ? "serviço" : "serviços"}
                      {c.last_service_at && ` · último em ${formatDate(c.last_service_at)}`}
                    </p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Ações">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link to="/flowclean/servicos/novo" search={{ customerId: c.id }}>
                          <CalendarPlus className="mr-2 h-4 w-4" /> Agendar serviço
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setEditing(c)}>
                        <Pencil className="mr-2 h-4 w-4" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive"
                        onSelect={() => setDeleting(c)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" /> Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {c.phone && (
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" /> {c.phone}
                  </p>
                )}
                {c.address && (
                  <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{" "}
                    <span className="line-clamp-2">{c.address}</span>
                  </p>
                )}
                {(c.maps_url || c.address) && (
                  <a
                    href={mapsUrl(c.address ?? "", c.maps_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Abrir no Maps
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <CustomerDialog
          customer={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}

      <AlertDialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.name} será removido. Clientes com serviços cadastrados não podem ser
              excluídos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={del.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (deleting) del.mutate(deleting.id);
              }}
            >
              {del.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FcShell>
  );
}

function CustomerDialog({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const save = useServerFn(fcSaveCustomer);
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    phone: formatPhoneBR(customer?.phone ?? ""),
    email: customer?.email ?? "",
    address: customer?.address ?? "",
    mapsUrl: customer?.maps_url ?? "",
    notes: customer?.notes ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          ...(customer ? { id: customer.id } : {}),
          name: form.name,
          phone: form.phone || null,
          email: form.email || null,
          address: form.address || null,
          mapsUrl: form.mapsUrl.trim() || null,
          notes: form.notes || null,
        },
      }),
    onSuccess: async () => {
      toast.success(customer ? "Cliente atualizado" : "Cliente cadastrado");
      await queryClient.invalidateQueries({ queryKey: ["fc", "customers"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next["name"] = "Informe o nome do cliente.";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) next["email"] = "E-mail inválido.";
    const digits = form.phone.replace(/\D/g, "");
    if (digits && digits.length !== 10 && digits.length !== 11)
      next["phone"] = "Telefone incompleto: DDD e número.";
    if (form.mapsUrl.trim() && !isGoogleMapsLink(form.mapsUrl))
      next["mapsUrl"] = "Cole o link do Google Maps (Compartilhar → Copiar link).";
    setErrors(next);
    if (Object.keys(next).length === 0) mutation.mutate();
  };

  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{customer ? "Editar cliente" : "Novo cliente"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="c-name">Nome *</Label>
            <Input id="c-name" value={form.name} onChange={set("name")} autoFocus />
            {errors["name"] && <p className="text-xs text-destructive">{errors["name"]}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="c-phone">Telefone</Label>
              <Input
                id="c-phone"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: formatPhoneBR(e.target.value) }))}
                inputMode="tel"
                placeholder="(99) 99999-9999"
                maxLength={15}
              />
              {errors["phone"] && <p className="text-xs text-destructive">{errors["phone"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-email">E-mail (opcional)</Label>
              <Input id="c-email" type="email" value={form.email} onChange={set("email")} />
              {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-address">Endereço</Label>
            <Input
              id="c-address"
              value={form.address}
              onChange={set("address")}
              placeholder="Rua, número, bairro, cidade"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-maps">Link do Google Maps</Label>
            <Input
              id="c-maps"
              value={form.mapsUrl}
              onChange={(e) => {
                const v = e.target.value;
                setForm((f) => ({ ...f, mapsUrl: /\s/.test(v.trim()) ? extractUrl(v) : v }));
              }}
              inputMode="url"
              placeholder="Cole aqui o link do Maps"
            />
            {errors["mapsUrl"] && <p className="text-xs text-destructive">{errors["mapsUrl"]}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-notes">Observações</Label>
            <Textarea id="c-notes" value={form.notes} onChange={set("notes")} rows={3} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
