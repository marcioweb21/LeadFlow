import { useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Loader2, Trash2, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { isGoogleMapsLink, STATUS_META, type ServiceStatus } from "@/lib/flowclean/shared";
import { cn } from "@/lib/utils";

export function StatusBadge({ status, className }: { status: ServiceStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        meta.badge,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export function FcStat({
  icon: Icon,
  label,
  value,
  tone = "primary",
}: {
  icon: typeof X;
  label: string;
  value: number | string;
  tone?: "primary" | "sky" | "amber" | "emerald" | "violet" | "red";
}) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    sky: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    violet: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    red: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  } as const;
  return (
    <div className="card-soft flex items-center gap-3 p-4">
      <span
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
          tones[tone],
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-2xl font-semibold tabular-nums leading-none">{value}</p>
        <p className="mt-1 truncate text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function PersonAvatar({
  name,
  url,
  className,
}: {
  name: string;
  url?: string | null;
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
  return url ? (
    <img
      src={url}
      alt={name}
      className={cn("h-10 w-10 shrink-0 rounded-full object-cover", className)}
    />
  ) : (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground",
        className,
      )}
      aria-label={name}
    >
      {initials || "?"}
    </span>
  );
}

export function EmptyBox({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: typeof X;
  title: string;
  text?: string | undefined;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      {text && <p className="max-w-sm text-xs text-muted-foreground">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function LoadingBlock({ label = "Carregando…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

export function ErrorBlock({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center text-sm">
      <p className="font-medium text-destructive">Não foi possível carregar.</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {error instanceof Error ? error.message : String(error)}
      </p>
      {onRetry && (
        <button
          className="mt-3 text-xs font-medium text-primary underline-offset-4 hover:underline"
          onClick={onRetry}
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}

export type GalleryImage = { id: string; url: string | null; label?: string; removable?: boolean };

/** Grade de miniaturas com ampliação em tela cheia. */
export function PhotoGallery({
  images,
  onRemove,
  removingId,
  emptyText = "Nenhuma foto.",
}: {
  images: GalleryImage[];
  onRemove?: ((id: string) => void) | undefined;
  removingId?: string | null | undefined;
  emptyText?: string;
}) {
  const [index, setIndex] = useState<number | null>(null);
  if (images.length === 0) return <p className="text-xs text-muted-foreground">{emptyText}</p>;
  const current = index === null ? null : images[index];

  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
        {images.map((img, i) => (
          <div
            key={img.id}
            className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
          >
            {img.url ? (
              <button
                type="button"
                className="h-full w-full"
                onClick={() => setIndex(i)}
                aria-label="Ampliar foto"
              >
                <img
                  src={img.url}
                  alt={img.label ?? "Foto do serviço"}
                  loading="lazy"
                  className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                />
              </button>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                <ImageOff className="h-5 w-5" />
              </div>
            )}
            {img.label && (
              <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                {img.label}
              </span>
            )}
            {onRemove && img.removable !== false && (
              <button
                type="button"
                onClick={() => onRemove(img.id)}
                disabled={removingId === img.id}
                className="absolute right-1 top-1 rounded-full bg-black/60 p-1.5 text-white opacity-100 transition hover:bg-black/80 sm:opacity-0 sm:group-hover:opacity-100"
                aria-label="Remover foto"
              >
                {removingId === img.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        ))}
      </div>

      <Dialog open={index !== null} onOpenChange={(o) => !o && setIndex(null)}>
        <DialogContent className="max-w-4xl border-0 bg-black/95 p-2 sm:p-4">
          <DialogTitle className="sr-only">Foto ampliada</DialogTitle>
          {current?.url && (
            <img
              src={current.url}
              alt={current.label ?? "Foto ampliada"}
              className="mx-auto max-h-[78vh] w-auto rounded-md object-contain"
            />
          )}
          {images.length > 1 && index !== null && (
            <div className="flex items-center justify-between text-white">
              <button
                className="rounded-full p-2 hover:bg-white/10"
                onClick={() => setIndex((index - 1 + images.length) % images.length)}
                aria-label="Foto anterior"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="text-xs text-white/70">
                {index + 1} de {images.length}
              </span>
              <button
                className="rounded-full p-2 hover:bg-white/10"
                onClick={() => setIndex((index + 1) % images.length)}
                aria-label="Próxima foto"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ----------- Datas no fuso do navegador ----------- */

export function toDateInput(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function toTimeInput(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Combina data (AAAA-MM-DD) e hora (HH:MM) locais em ISO UTC. */
export function combineLocal(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0).toISOString();
}

export function sameLocalDay(iso: string, day: Date) {
  const d = new Date(iso);
  return (
    d.getFullYear() === day.getFullYear() &&
    d.getMonth() === day.getMonth() &&
    d.getDate() === day.getDate()
  );
}

/** Link do Maps: o colado no cadastro (ponto exato) ou, sem ele, a busca pelo endereço. */
export function mapsUrl(address: string, link?: string | null) {
  if (link && isGoogleMapsLink(link)) return link.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function whatsappUrl(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}`;
}
