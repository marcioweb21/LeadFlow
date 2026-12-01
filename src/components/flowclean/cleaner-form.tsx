import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Camera, Check, Copy, KeyRound, Link2, Loader2, MessageCircle, UserX } from "lucide-react";
import {
  fcCreateCleaner,
  fcCreateCleanerInvite,
  fcDeleteCleaner,
  fcGrantCleanerAccess,
  fcSetCleanerPhoto,
  fcUpdateCleaner,
} from "@/lib/flowclean.functions";
import { formatCpf, isValidCpf } from "@/lib/flowclean/shared";
import { uploadFcImage, validateImage } from "@/components/flowclean/upload";
import { PersonAvatar } from "@/components/flowclean/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export type CleanerFormData = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  birth_date: string | null;
  address: string | null;
  notes: string | null;
  cpf: string | null;
  mei: string | null;
  service_region: string | null;
  status: "active" | "inactive";
  photo_url: string | null;
  has_access: boolean;
};

type Access = "none" | "password" | "invite";

/** Link do convite pronto para copiar ou mandar pelo WhatsApp. */
export function InviteLinkView({
  url,
  expiresAt,
  onDone,
}: {
  url: string;
  expiresAt: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const days = Math.max(1, Math.round((new Date(expiresAt).getTime() - Date.now()) / 86_400_000));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  };
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(
    `Olá! Complete seu cadastro de higienizador no FlowClean por este link: ${url}`,
  )}`;
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="invite-url">Link de cadastro</Label>
        <Input
          id="invite-url"
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className="font-mono text-xs"
        />
        <p className="text-xs text-muted-foreground">
          Vale por {days} {days === 1 ? "dia" : "dias"} e só pode ser usado uma vez. Guarde ou envie
          agora: depois de fechar esta janela o link não aparece de novo (você pode gerar outro).
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="button" variant="outline" onClick={() => void copy()}>
          {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
          {copied ? "Copiado" : "Copiar link"}
        </Button>
        <Button type="button" variant="outline" asChild>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="mr-2 h-4 w-4" /> Enviar pelo WhatsApp
          </a>
        </Button>
      </div>
      <DialogFooter>
        <Button type="button" onClick={onDone}>
          Concluir
        </Button>
      </DialogFooter>
    </div>
  );
}

/** Cadastro e edição de higienizador, com foto e (opcional) acesso próprio ao sistema. */
export function CleanerDialog({
  cleaner,
  onClose,
}: {
  cleaner: CleanerFormData | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const create = useServerFn(fcCreateCleaner);
  const update = useServerFn(fcUpdateCleaner);
  const setPhoto = useServerFn(fcSetCleanerPhoto);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    fullName: cleaner?.full_name ?? "",
    phone: cleaner?.phone ?? "",
    email: cleaner?.email ?? "",
    birthDate: cleaner?.birth_date ?? "",
    address: cleaner?.address ?? "",
    notes: cleaner?.notes ?? "",
    cpf: formatCpf(cleaner?.cpf),
    mei: cleaner?.mei ?? "",
    serviceRegion: cleaner?.service_region ?? "",
    active: (cleaner?.status ?? "active") === "active",
  });
  const [access, setAccess] = useState<Access>("none");
  const [inviteLabel, setInviteLabel] = useState("");
  const [invite, setInvite] = useState<{ url: string; expiresAt: string } | null>(null);
  const createInvite = useServerFn(fcCreateCleanerInvite);
  // Convite: quem preenche a ficha é o próprio higienizador, então nada é cadastrado aqui.
  const inviteMode = !cleaner && access === "invite";
  const [password, setPassword] = useState("");
  const [photo, setPhotoFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(cleaner?.photo_url ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: async () => {
      const base = {
        fullName: form.fullName,
        phone: form.phone || null,
        email: form.email || null,
        birthDate: form.birthDate || null,
        address: form.address || null,
        notes: form.notes || null,
        cpf: form.cpf || null,
        mei: form.mei || null,
        serviceRegion: form.serviceRegion || null,
        status: (form.active ? "active" : "inactive") as "active" | "inactive",
      };
      if (inviteMode) {
        const created = await createInvite({ data: { label: inviteLabel || null } });
        setInvite(created);
        return null;
      }
      let id = cleaner?.id;
      if (cleaner) {
        await update({ data: { id: cleaner.id, ...base } });
      } else {
        const created = await create({
          data: {
            ...base,
            access: access === "password" ? ("password" as const) : ("none" as const),
            ...(access === "password" ? { password } : {}),
          },
        });
        id = created.id;
      }
      if (photo && id) {
        try {
          const path = await uploadFcImage(photo, "cleaner", id);
          await setPhoto({ data: { id, path } });
        } catch (e) {
          toast.error(`Cadastro salvo, mas a foto não foi enviada: ${(e as Error).message}`);
        }
      }
      return id;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
      if (inviteMode) {
        toast.success("Link de convite gerado");
        return; // a janela continua aberta para mostrar o link
      }
      toast.success(cleaner ? "Higienizador atualizado" : "Higienizador cadastrado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    const problem = validateImage(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setPhotoFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (inviteMode) {
      setErrors({});
      mutation.mutate();
      return;
    }
    if (form.cpf.trim() && !isValidCpf(form.cpf)) next["cpf"] = "CPF inválido.";
    if (form.fullName.trim().length < 2) next["fullName"] = "Informe o nome completo.";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) next["email"] = "E-mail inválido.";
    if (!cleaner && access !== "none" && !form.email)
      next["email"] = "O e-mail é obrigatório para criar o acesso.";
    if (!cleaner && access === "password" && password.length < 8)
      next["password"] = "Mínimo de 8 caracteres.";
    setErrors(next);
    if (Object.keys(next).length === 0) mutation.mutate();
  };

  const set =
    (
      k:
        | "fullName"
        | "phone"
        | "email"
        | "birthDate"
        | "address"
        | "notes"
        | "mei"
        | "serviceRegion",
    ) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const accessOptions: { key: Access; icon: typeof Link2; title: string; text: string }[] = [
    { key: "none", icon: UserX, title: "Sem acesso", text: "Apenas controle administrativo" },
    {
      key: "password",
      icon: KeyRound,
      title: "Definir senha",
      text: "Você define a senha inicial",
    },
    {
      key: "invite",
      icon: Link2,
      title: "Enviar convite",
      text: "Você gera um link e ele mesmo preenche a ficha",
    },
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && !mutation.isPending && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {invite ? "Convite pronto" : cleaner ? "Editar higienizador" : "Adicionar higienizador"}
          </DialogTitle>
          <DialogDescription>
            {invite
              ? "Mande o link ao profissional. Ele preenche a ficha e o cadastro aparece aqui."
              : "Dados do profissional que executa os serviços."}
          </DialogDescription>
        </DialogHeader>
        {invite ? (
          <InviteLinkView url={invite.url} expiresAt={invite.expiresAt} onDone={onClose} />
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            {inviteMode ? (
              <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
                <p className="text-sm">
                  Vamos gerar um <strong>link de cadastro</strong>. Quando o profissional abrir, vai
                  encontrar uma ficha para preencher (nome, e-mail, senha, CPF, MEI e região de
                  atendimento). Ao enviar, ele aparece na lista de higienizadores e já consegue
                  entrar com o e-mail e a senha que escolheu.
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="h-label">Nome para você identificar o convite (opcional)</Label>
                  <Input
                    id="h-label"
                    value={inviteLabel}
                    maxLength={120}
                    onChange={(e) => setInviteLabel(e.target.value)}
                    placeholder="Ex.: João da zona sul"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-4">
                  <PersonAvatar
                    name={form.fullName || "?"}
                    url={preview}
                    className="h-16 w-16 text-lg"
                  />
                  <div>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => pickPhoto(e.target.files?.[0])}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileRef.current?.click()}
                    >
                      <Camera className="mr-1.5 h-4 w-4" />{" "}
                      {preview ? "Trocar foto" : "Adicionar foto"}
                    </Button>
                    <p className="mt-1 text-xs text-muted-foreground">
                      JPG, PNG ou WEBP até 10 MB.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="h-name">Nome completo *</Label>
                  <Input id="h-name" value={form.fullName} onChange={set("fullName")} />
                  {errors["fullName"] && (
                    <p className="text-xs text-destructive">{errors["fullName"]}</p>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="h-phone">Telefone</Label>
                    <Input
                      id="h-phone"
                      value={form.phone}
                      onChange={set("phone")}
                      inputMode="tel"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="h-email">
                      E-mail{!cleaner && access !== "none" ? " *" : ""}
                    </Label>
                    <Input id="h-email" type="email" value={form.email} onChange={set("email")} />
                    {errors["email"] && (
                      <p className="text-xs text-destructive">{errors["email"]}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="h-birth">Data de nascimento</Label>
                    <Input
                      id="h-birth"
                      type="date"
                      value={form.birthDate}
                      onChange={set("birthDate")}
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex w-full items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                      Cadastro ativo
                      <Switch
                        checked={form.active}
                        onCheckedChange={(v) => setForm((f) => ({ ...f, active: v }))}
                      />
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="h-cpf">CPF</Label>
                    <Input
                      id="h-cpf"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="000.000.000-00"
                      value={form.cpf}
                      onChange={(e) => setForm((f) => ({ ...f, cpf: formatCpf(e.target.value) }))}
                    />
                    {errors["cpf"] && <p className="text-xs text-destructive">{errors["cpf"]}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="h-mei">MEI (CNPJ)</Label>
                    <Input
                      id="h-mei"
                      autoComplete="off"
                      placeholder="Se tiver MEI, informe o CNPJ"
                      maxLength={30}
                      value={form.mei}
                      onChange={set("mei")}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="h-region">Região em que atende</Label>
                  <Input
                    id="h-region"
                    maxLength={200}
                    placeholder="Ex.: Zona Sul e Centro de São Paulo"
                    value={form.serviceRegion}
                    onChange={set("serviceRegion")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="h-address">Endereço</Label>
                  <Input id="h-address" value={form.address} onChange={set("address")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="h-notes">Observações internas</Label>
                  <Textarea id="h-notes" value={form.notes} onChange={set("notes")} rows={3} />
                </div>
              </>
            )}

            {!cleaner && (
              <div className="space-y-2">
                <Label>Acesso ao sistema</Label>
                <div className="grid gap-2 sm:grid-cols-3">
                  {accessOptions.map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      onClick={() => setAccess(o.key)}
                      className={cn(
                        "rounded-lg border p-3 text-left transition",
                        access === o.key
                          ? "border-primary bg-primary/5 ring-1 ring-primary"
                          : "border-border hover:bg-muted/50",
                      )}
                    >
                      <o.icon
                        className={cn(
                          "h-4 w-4",
                          access === o.key ? "text-primary" : "text-muted-foreground",
                        )}
                      />
                      <p className="mt-1.5 text-sm font-medium">{o.title}</p>
                      <p className="text-xs text-muted-foreground">{o.text}</p>
                    </button>
                  ))}
                </div>
                {access === "password" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="h-pass">Senha inicial *</Label>
                    <Input
                      id="h-pass"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    {errors["password"] && (
                      <p className="text-xs text-destructive">{errors["password"]}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Entregue a senha ao profissional; ele entra pelo mesmo endereço de login.
                    </p>
                  </div>
                )}
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={mutation.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{" "}
                {inviteMode ? "Gerar link de convite" : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Libera acesso próprio a um higienizador cadastrado sem login (senha definida aqui ou link de convite). */
export function GrantAccessDialog({
  cleanerId,
  defaultEmail,
  onClose,
}: {
  cleanerId: string;
  defaultEmail: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const grant = useServerFn(fcGrantCleanerAccess);
  const createInvite = useServerFn(fcCreateCleanerInvite);
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [mode, setMode] = useState<"password" | "invite">("invite");
  const [password, setPassword] = useState("");
  const [invite, setInvite] = useState<{ url: string; expiresAt: string } | null>(null);
  const mutation = useMutation({
    mutationFn: async () => {
      if (mode === "invite") {
        setInvite(await createInvite({ data: { cleanerId } }));
        return;
      }
      await grant({ data: { id: cleanerId, email, password } });
    },
    onSuccess: async () => {
      if (mode === "invite") {
        toast.success("Link de convite gerado");
        return;
      }
      toast.success("Acesso criado");
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const valid = mode === "invite" || (/^\S+@\S+\.\S+$/.test(email) && password.length >= 8);
  const finish = async () => {
    await queryClient.invalidateQueries({ queryKey: ["fc"] });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && void finish()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Liberar acesso ao FlowClean</DialogTitle>
          <DialogDescription>
            O profissional verá apenas os serviços atribuídos a ele.
          </DialogDescription>
        </DialogHeader>
        {invite ? (
          <InviteLinkView
            url={invite.url}
            expiresAt={invite.expiresAt}
            onDone={() => void finish()}
          />
        ) : (
          <>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {(["invite", "password"] as const).map((m) => (
                  <Button
                    key={m}
                    type="button"
                    variant={mode === m ? "default" : "outline"}
                    onClick={() => setMode(m)}
                  >
                    {m === "invite" ? "Enviar convite" : "Definir senha"}
                  </Button>
                ))}
              </div>
              {mode === "invite" ? (
                <p className="text-sm text-muted-foreground">
                  Gera um link para o profissional completar a ficha e escolher o próprio e-mail e
                  senha. Os dados que você já cadastrou aparecem preenchidos.
                </p>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="g-email">E-mail</Label>
                    <Input
                      id="g-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="g-pass">Senha inicial (mín. 8)</Label>
                    <Input
                      id="g-pass"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                Cancelar
              </Button>
              <Button disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
                {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{" "}
                {mode === "invite" ? "Gerar link" : "Liberar acesso"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Confirmação para excluir o cadastro do higienizador de vez (só administrador). */
export function DeleteCleanerDialog({
  cleaner,
  serviceCount,
  onClose,
  onDeleted,
}: {
  cleaner: { id: string; full_name: string; has_access: boolean };
  serviceCount: number;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const queryClient = useQueryClient();
  const remove = useServerFn(fcDeleteCleaner);
  const mutation = useMutation({
    mutationFn: () => remove({ data: { id: cleaner.id, confirm: true } }),
    onSuccess: async (result) => {
      toast.success(
        result.accountRemoved
          ? "Cadastro e login excluídos"
          : "Cadastro excluído (o login foi mantido porque a conta também é usada em outro lugar)",
      );
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
      onClose();
      onDeleted?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AlertDialog open onOpenChange={(o) => !o && !mutation.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir {cleaner.full_name}?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>Isto apaga de vez e não pode ser desfeito:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>a ficha do profissional (dados, CPF, MEI, região e foto);</li>
                <li>os convites pendentes dele;</li>
                {cleaner.has_access && (
                  <li>
                    o acesso ao sistema (login e avisos no celular), se a conta não for usada em
                    outro lugar.
                  </li>
                )}
              </ul>
              {serviceCount > 0 && (
                <p>
                  Os <strong>{serviceCount}</strong> serviço(s) dele continuam no histórico e no
                  financeiro da empresa, só que sem higienizador. Para não perder o histórico,
                  considere apenas <strong>Desativar</strong>.
                </p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Excluir
            definitivamente
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
