import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Camera, KeyRound, Loader2, Mail, UserX } from "lucide-react";
import {
  fcCreateCleaner,
  fcGrantCleanerAccess,
  fcSetCleanerPhoto,
  fcUpdateCleaner,
} from "@/lib/flowclean.functions";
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
import { cn } from "@/lib/utils";

export type CleanerFormData = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  birth_date: string | null;
  address: string | null;
  notes: string | null;
  status: "active" | "inactive";
  photo_url: string | null;
  has_access: boolean;
};

type Access = "none" | "password" | "invite";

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
    active: (cleaner?.status ?? "active") === "active",
  });
  const [access, setAccess] = useState<Access>("none");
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
        status: (form.active ? "active" : "inactive") as "active" | "inactive",
      };
      let id = cleaner?.id;
      if (cleaner) {
        await update({ data: { id: cleaner.id, ...base } });
      } else {
        const created = await create({
          data: { ...base, access, ...(access === "password" ? { password } : {}) },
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
      toast.success(
        cleaner
          ? "Higienizador atualizado"
          : access === "invite"
            ? "Higienizador cadastrado e convite enviado por e-mail"
            : "Higienizador cadastrado",
      );
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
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
    (k: "fullName" | "phone" | "email" | "birthDate" | "address" | "notes") =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const accessOptions: { key: Access; icon: typeof Mail; title: string; text: string }[] = [
    { key: "none", icon: UserX, title: "Sem acesso", text: "Apenas controle administrativo" },
    {
      key: "password",
      icon: KeyRound,
      title: "Definir senha",
      text: "Você define a senha inicial",
    },
    { key: "invite", icon: Mail, title: "Enviar convite", text: "O profissional recebe um e-mail" },
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && !mutation.isPending && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{cleaner ? "Editar higienizador" : "Adicionar higienizador"}</DialogTitle>
          <DialogDescription>Dados do profissional que executa os serviços.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="flex items-center gap-4">
            <PersonAvatar name={form.fullName || "?"} url={preview} className="h-16 w-16 text-lg" />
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
                <Camera className="mr-1.5 h-4 w-4" /> {preview ? "Trocar foto" : "Adicionar foto"}
              </Button>
              <p className="mt-1 text-xs text-muted-foreground">JPG, PNG ou WEBP até 10 MB.</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="h-name">Nome completo *</Label>
            <Input id="h-name" value={form.fullName} onChange={set("fullName")} />
            {errors["fullName"] && <p className="text-xs text-destructive">{errors["fullName"]}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="h-phone">Telefone</Label>
              <Input id="h-phone" value={form.phone} onChange={set("phone")} inputMode="tel" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-email">E-mail{!cleaner && access !== "none" ? " *" : ""}</Label>
              <Input id="h-email" type="email" value={form.email} onChange={set("email")} />
              {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-birth">Data de nascimento</Label>
              <Input id="h-birth" type="date" value={form.birthDate} onChange={set("birthDate")} />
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
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="h-address">Endereço</Label>
            <Input id="h-address" value={form.address} onChange={set("address")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="h-notes">Observações internas</Label>
            <Textarea id="h-notes" value={form.notes} onChange={set("notes")} rows={3} />
          </div>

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
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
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

/** Libera acesso próprio a um higienizador cadastrado sem login. */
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
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [mode, setMode] = useState<"password" | "invite">("invite");
  const [password, setPassword] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      grant({ data: { id: cleanerId, email, mode, ...(mode === "password" ? { password } : {}) } }),
    onSuccess: async () => {
      toast.success(mode === "invite" ? "Convite enviado" : "Acesso criado");
      await queryClient.invalidateQueries({ queryKey: ["fc"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const valid = /^\S+@\S+\.\S+$/.test(email) && (mode === "invite" || password.length >= 8);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Liberar acesso ao FlowClean</DialogTitle>
          <DialogDescription>
            O profissional verá apenas os serviços atribuídos a ele.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="g-email">E-mail</Label>
            <Input
              id="g-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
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
          {mode === "password" && (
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
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Liberar acesso
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
