import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, ExternalLink, ImagePlus, Loader2, MapPin, UserPlus, Users } from "lucide-react";
import {
  fcAddPhoto,
  fcCreateService,
  fcListCleaners,
  fcListCustomers,
  fcListServiceTypes,
  fcUpdateService,
} from "@/lib/flowclean.functions";
import { uploadFcImage, validateImage } from "@/components/flowclean/upload";
import { PhotoGallery, combineLocal, toDateInput, toTimeInput } from "@/components/flowclean/ui";
import {
  extractUrl,
  formatPhoneBR,
  isGoogleMapsLink,
  type ServiceItem,
} from "@/lib/flowclean/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type ServiceFormInitial = {
  id: string;
  customer_id: string;
  customer_phone: string | null;
  address: string;
  maps_url: string | null;
  service_type_id: string | null;
  service_items: ServiceItem[] | null;
  description: string | null;
  scheduled_start: string;
  scheduled_end: string;
  price: number | null;
  cleaner_id: string | null;
  internal_notes: string | null;
};

type PendingPhoto = { id: string; file: File; url: string };
type SelectedItem = { typeId: string; name: string; price: string };

/** "1.234,56" → 1234.56; vazio → null; inválido → NaN. */
function parseMoney(v: string) {
  if (!v.trim()) return null;
  return Number(v.replace(/\./g, "").replace(",", "."));
}
const formatMoney = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function initialItems(initial: ServiceFormInitial | undefined): SelectedItem[] {
  if (!initial) return [];
  const items = initial.service_items ?? [];
  if (items.length)
    return items
      .filter((i) => i.type_id)
      .map((i) => ({
        typeId: i.type_id!,
        name: i.name,
        price: i.price != null && items.length > 1 ? formatMoney(i.price) : "",
      }));
  return initial.service_type_id ? [{ typeId: initial.service_type_id, name: "", price: "" }] : [];
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card-soft space-y-4 p-4 sm:p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function FieldError({ msg }: { msg: string | undefined }) {
  return msg ? <p className="text-xs text-destructive">{msg}</p> : null;
}

/** Formulário de cadastro/edição de serviço (fotos só no cadastro; depois, pela tela de detalhes). */
export function ServiceForm({
  initial,
  defaultCustomerId,
  onDone,
  onCancel,
}: {
  initial?: ServiceFormInitial | undefined;
  defaultCustomerId?: string | undefined;
  onDone: (serviceId: string) => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const create = useServerFn(fcCreateService);
  const update = useServerFn(fcUpdateService);
  const addPhoto = useServerFn(fcAddPhoto);
  const fileRef = useRef<HTMLInputElement>(null);

  const customers = useQuery({
    queryKey: ["fc", "customers", ""],
    queryFn: () => fcListCustomers({ data: {} }),
  });
  const types = useQuery({
    queryKey: ["fc", "service-types", "active"],
    queryFn: () => fcListServiceTypes({ data: {} }),
  });
  const cleaners = useQuery({
    queryKey: ["fc", "cleaners", "active"],
    queryFn: () => fcListCleaners({ data: { includeInactive: false } }),
  });

  const [newCustomer, setNewCustomer] = useState(false);
  const [f, setF] = useState(() => ({
    customerId: initial?.customer_id ?? defaultCustomerId ?? "",
    newName: "",
    phone: formatPhoneBR(initial?.customer_phone ?? ""),
    address: initial?.address ?? "",
    mapsUrl: initial?.maps_url ?? "",
    description: initial?.description ?? "",
    date: initial ? toDateInput(initial.scheduled_start) : toDateInput(new Date().toISOString()),
    start: initial ? toTimeInput(initial.scheduled_start) : "09:00",
    end: initial ? toTimeInput(initial.scheduled_end) : "10:30",
    price: initial?.price != null ? formatMoney(initial.price) : "",
    cleanerId: initial?.cleaner_id ?? "none",
    notes: initial?.internal_notes ?? "",
  }));
  const [items, setItems] = useState<SelectedItem[]>(() => initialItems(initial));
  // Enquanto o valor total não for digitado à mão, ele acompanha a soma dos serviços.
  const [priceTouched, setPriceTouched] = useState(Boolean(initial?.price != null));
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<string | null>(null);

  // Ao escolher um cliente existente, preenche telefone e endereço vazios.
  const selectedCustomer = useMemo(
    () => (customers.data ?? []).find((c) => c.id === f.customerId),
    [customers.data, f.customerId],
  );
  useEffect(() => {
    if (!selectedCustomer || initial) return;
    setF((cur) => ({
      ...cur,
      phone: cur.phone || formatPhoneBR(selectedCustomer.phone ?? ""),
      address: cur.address || selectedCustomer.address || "",
      mapsUrl: cur.mapsUrl || selectedCustomer.maps_url || "",
    }));
  }, [selectedCustomer, initial]);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const set =
    (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setF((cur) => ({ ...cur, [k]: e.target.value }));

  const itemsTotal = useMemo(() => {
    const prices = items
      .map((i) => parseMoney(i.price))
      .filter((n): n is number => n != null && !Number.isNaN(n));
    return prices.length ? prices.reduce((a, b) => a + b, 0) : null;
  }, [items]);
  useEffect(() => {
    if (priceTouched) return;
    setF((cur) => ({ ...cur, price: itemsTotal == null ? "" : formatMoney(itemsTotal) }));
  }, [itemsTotal, priceTouched]);

  const toggleType = (id: string, name: string) =>
    setItems((cur) =>
      cur.some((i) => i.typeId === id)
        ? cur.filter((i) => i.typeId !== id)
        : [...cur, { typeId: id, name, price: "" }],
    );
  const setItemPrice = (id: string, price: string) =>
    setItems((cur) => cur.map((i) => (i.typeId === id ? { ...i, price } : i)));

  // Tipos ativos + os já escolhidos que foram desativados depois (edição).
  const typeOptions = useMemo(() => {
    const active = (types.data ?? []).map((t) => ({ id: t.id, name: t.name }));
    const extra = items
      .filter((i) => !active.some((t) => t.id === i.typeId))
      .map((i) => ({ id: i.typeId, name: i.name || "Serviço anterior" }));
    return [...active, ...extra];
  }, [types.data, items]);

  const mapsValid = !f.mapsUrl.trim() || isGoogleMapsLink(f.mapsUrl);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const next: PendingPhoto[] = [];
    for (const file of Array.from(files)) {
      const problem = validateImage(file);
      if (problem) {
        toast.error(problem);
        continue;
      }
      next.push({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
    }
    setPhotos((cur) => [...cur, ...next]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (newCustomer) {
      if (f.newName.trim().length < 2) e["customer"] = "Informe o nome do novo cliente.";
    } else if (!f.customerId) e["customer"] = "Selecione um cliente.";
    if (f.address.trim().length < 5) e["address"] = "Informe o endereço completo do atendimento.";
    const digits = f.phone.replace(/\D/g, "");
    if (digits && digits.length !== 10 && digits.length !== 11)
      e["phone"] = "Telefone incompleto: DDD e número.";
    if (!mapsValid) e["mapsUrl"] = "Cole o link do Google Maps (Compartilhar → Copiar link).";
    if (!items.length) e["typeId"] = "Selecione ao menos um serviço.";
    else if (items.some((i) => Number.isNaN(parseMoney(i.price) ?? 0)))
      e["typeId"] = "Valor de serviço inválido.";
    if (!f.date) e["date"] = "Informe a data.";
    if (!f.start || !f.end) e["time"] = "Informe o horário.";
    else if (f.end <= f.start) e["time"] = "O horário final precisa ser depois do inicial.";
    if (Number.isNaN(parseMoney(f.price) ?? 0)) e["price"] = "Valor inválido.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...(newCustomer
          ? {
              newCustomer: {
                name: f.newName.trim(),
                ...(f.phone.trim() ? { phone: f.phone.trim() } : {}),
              },
            }
          : { customerId: f.customerId }),
        customerPhone: f.phone || null,
        address: f.address,
        mapsUrl: f.mapsUrl.trim() || null,
        serviceItems: items.map((i) => ({ typeId: i.typeId, price: parseMoney(i.price) })),
        description: f.description || null,
        scheduledStart: combineLocal(f.date, f.start),
        scheduledEnd: combineLocal(f.date, f.end),
        price: parseMoney(f.price),
        cleanerId: f.cleanerId === "none" ? null : f.cleanerId,
        internalNotes: f.notes || null,
      };

      if (initial) {
        await update({ data: { id: initial.id, ...payload, customerId: f.customerId } });
        return initial.id;
      }
      const created = await create({ data: payload });

      let failed = 0;
      for (const [i, p] of photos.entries()) {
        setUploading(`Enviando fotos ${i + 1} de ${photos.length}…`);
        try {
          const path = await uploadFcImage(p.file, "service", created.id);
          await addPhoto({ data: { serviceId: created.id, path, kind: "before" } });
        } catch {
          failed += 1;
        }
      }
      setUploading(null);
      if (failed)
        toast.error(
          `${failed} foto(s) não foram enviadas. Você pode adicioná-las nos detalhes do serviço.`,
        );
      return created.id;
    },
    onSuccess: async (id) => {
      toast.success(initial ? "Serviço atualizado" : "Serviço cadastrado com checklist gerado");
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
      onDone(id);
    },
    onError: (e: Error) => {
      setUploading(null);
      toast.error(e.message);
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) mutation.mutate();
  };

  const busy = mutation.isPending;

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-3xl space-y-4 pb-10">
      <Section title="Informações do cliente">
        {!initial && (
          <div className="inline-flex rounded-lg border border-border p-0.5">
            <button
              type="button"
              onClick={() => setNewCustomer(false)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${!newCustomer ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              <Users className="h-4 w-4" /> Cliente existente
            </button>
            <button
              type="button"
              onClick={() => setNewCustomer(true)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${newCustomer ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              <UserPlus className="h-4 w-4" /> Novo cliente
            </button>
          </div>
        )}
        {newCustomer ? (
          <div className="space-y-1.5">
            <Label htmlFor="s-newname">Nome do cliente *</Label>
            <Input id="s-newname" value={f.newName} onChange={set("newName")} autoComplete="off" />
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label>Cliente *</Label>
            <Select
              value={f.customerId}
              onValueChange={(v) => setF((cur) => ({ ...cur, customerId: v }))}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={customers.isLoading ? "Carregando clientes…" : "Selecione o cliente"}
                />
              </SelectTrigger>
              <SelectContent>
                {(customers.data ?? []).length === 0 && (
                  <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                    Nenhum cliente. Use “Novo cliente”.
                  </div>
                )}
                {(customers.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <FieldError msg={errors["customer"]} />
        <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="s-phone">Telefone</Label>
            <Input
              id="s-phone"
              value={f.phone}
              onChange={(e) => setF((cur) => ({ ...cur, phone: formatPhoneBR(e.target.value) }))}
              inputMode="tel"
              placeholder="(99) 99999-9999"
              maxLength={15}
            />
            <FieldError msg={errors["phone"]} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-address">Endereço completo do atendimento *</Label>
            <Input
              id="s-address"
              value={f.address}
              onChange={set("address")}
              placeholder="Rua, número, complemento, bairro, cidade"
            />
            <FieldError msg={errors["address"]} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-maps">Localização no Google Maps</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="s-maps"
                value={f.mapsUrl}
                onChange={(e) => {
                  const v = e.target.value;
                  // O "Compartilhar" do Maps cola nome + link: guarda só o link.
                  setF((cur) => ({ ...cur, mapsUrl: /\s/.test(v.trim()) ? extractUrl(v) : v }));
                }}
                inputMode="url"
                placeholder="Cole aqui o link do Maps"
                className="pl-9"
              />
            </div>
            {f.mapsUrl.trim() && mapsValid && (
              <Button type="button" variant="outline" asChild>
                <a href={f.mapsUrl.trim()} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-1.5 h-4 w-4" /> Abrir
                </a>
              </Button>
            )}
          </div>
          {errors["mapsUrl"] ? (
            <FieldError msg={errors["mapsUrl"]} />
          ) : (
            <p className="text-xs text-muted-foreground">
              No Google Maps, abra o local, toque em <b>Compartilhar</b> → <b>Copiar link</b> e
              cole aqui.
            </p>
          )}
        </div>
      </Section>

      <Section title="Informações do serviço">
        <div className="space-y-2">
          <Label>Serviços *</Label>
          <p className="-mt-1 text-xs text-muted-foreground">
            Selecione um ou mais. O valor de cada um é opcional e entra na soma do total.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {typeOptions.map((t) => {
              const sel = items.find((i) => i.typeId === t.id);
              return (
                <div
                  key={t.id}
                  className={`rounded-lg border transition-colors ${sel ? "border-primary bg-primary/5" : "border-border"}`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={Boolean(sel)}
                    onClick={() => toggleType(t.id, t.name)}
                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${sel ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"}`}
                    >
                      {sel && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="font-medium">{t.name}</span>
                  </button>
                  {sel && (
                    <div className="flex items-center gap-2 px-3 pb-2.5">
                      <span className="text-xs text-muted-foreground">R$</span>
                      <Input
                        aria-label={`Valor de ${t.name}`}
                        inputMode="decimal"
                        placeholder="0,00 (opcional)"
                        value={sel.price}
                        onChange={(e) => setItemPrice(t.id, e.target.value)}
                        className="h-8"
                      />
                    </div>
                  )}
                </div>
              );
            })}
            {types.isLoading && <p className="text-xs text-muted-foreground">Carregando serviços…</p>}
          </div>
          {items.length > 1 && (
            <p className="text-xs text-muted-foreground">
              {items.length} serviços selecionados
              {itemsTotal != null && (
                <>
                  {" "}
                  · soma: <b>R$ {formatMoney(itemsTotal)}</b>
                </>
              )}
            </p>
          )}
          <FieldError msg={errors["typeId"]} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Higienizador responsável</Label>
            <Select
              value={f.cleanerId}
              onValueChange={(v) => setF((cur) => ({ ...cur, cleanerId: v }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Definir depois</SelectItem>
                {(cleaners.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.full_name}
                  </SelectItem>
                ))}
                {initial?.cleaner_id &&
                  !(cleaners.data ?? []).some((c) => c.id === initial.cleaner_id) && (
                    <SelectItem value={initial.cleaner_id}>Profissional atual (inativo)</SelectItem>
                  )}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-desc">Descrição do serviço</Label>
          <Textarea
            id="s-desc"
            value={f.description}
            onChange={set("description")}
            rows={3}
            placeholder="Ex.: sofá 3 lugares retrátil, mancha no assento central"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label htmlFor="s-date">Data *</Label>
            <Input id="s-date" type="date" value={f.date} onChange={set("date")} />
            <FieldError msg={errors["date"]} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-start">Início *</Label>
            <Input id="s-start" type="time" value={f.start} onChange={set("start")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-end">Término *</Label>
            <Input id="s-end" type="time" value={f.end} onChange={set("end")} />
          </div>
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label htmlFor="s-price">Valor total (R$)</Label>
            <Input
              id="s-price"
              inputMode="decimal"
              value={f.price}
              onChange={(e) => {
                setPriceTouched(e.target.value.trim() !== "");
                setF((cur) => ({ ...cur, price: e.target.value }));
              }}
              placeholder="0,00"
            />
            <FieldError msg={errors["price"]} />
          </div>
        </div>
        <FieldError msg={errors["time"]} />
        <div className="space-y-1.5">
          <Label htmlFor="s-notes">Observações</Label>
          <Textarea id="s-notes" value={f.notes} onChange={set("notes")} rows={3} />
          <p className="text-xs text-muted-foreground">
            O higienizador também vê estas observações (o valor continua oculto para ele).
          </p>
        </div>
      </Section>

      {!initial && (
        <Section title="Fotos do serviço">
          <p className="-mt-2 text-xs text-muted-foreground">
            Fotos dos móveis que serão higienizados. Você pode adicionar mais depois, nos detalhes
            do serviço.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
          <PhotoGallery
            images={photos.map((p) => ({ id: p.id, url: p.url }))}
            onRemove={(id) =>
              setPhotos((cur) => {
                const target = cur.find((p) => p.id === id);
                if (target) URL.revokeObjectURL(target.url);
                return cur.filter((p) => p.id !== id);
              })
            }
            emptyText="Nenhuma foto selecionada."
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            <ImagePlus className="mr-1.5 h-4 w-4" /> Adicionar fotos
          </Button>
        </Section>
      )}

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:rounded-xl sm:border">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {uploading ?? (initial ? "Salvar alterações" : "Cadastrar serviço")}
        </Button>
      </div>
    </form>
  );
}
