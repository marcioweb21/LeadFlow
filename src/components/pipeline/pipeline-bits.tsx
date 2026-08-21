import { cn } from "@/lib/utils";

/** Paleta de status do lead (classificação), derivada do rótulo salvo no CRM. */
export type LeadStatusTone = "cold" | "nurture" | "warm" | "hot" | "neutral";

const TONE: Record<LeadStatusTone, { dot: string; text: string; bar: string; chip: string }> = {
  cold: { dot: "bg-rose-500", text: "text-rose-600", bar: "bg-rose-500", chip: "bg-rose-50 text-rose-700" },
  nurture: { dot: "bg-sky-500", text: "text-sky-600", bar: "bg-sky-500", chip: "bg-sky-50 text-sky-700" },
  warm: { dot: "bg-amber-500", text: "text-amber-600", bar: "bg-amber-500", chip: "bg-amber-50 text-amber-700" },
  hot: { dot: "bg-emerald-500", text: "text-emerald-600", bar: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700" },
  neutral: { dot: "bg-slate-400", text: "text-muted-foreground", bar: "bg-slate-300", chip: "bg-muted text-muted-foreground" },
};

export function statusTone(classification: string | null | undefined): LeadStatusTone {
  const l = (classification ?? "").toLowerCase();
  if (!l) return "neutral";
  if (l.includes("desqualific") || l.includes("frio")) return "cold";
  if (l.includes("nurture") || l.includes("nutri")) return "nurture";
  if (l.includes("morno")) return "warm";
  if (l.includes("quente") || l.includes("altamente")) return "hot";
  return "neutral";
}

export function toneClasses(tone: LeadStatusTone) {
  return TONE[tone];
}

export const STATUS_LEGEND: { label: string; tone: LeadStatusTone }[] = [
  { label: "Desqualificado", tone: "cold" },
  { label: "Nurture", tone: "nurture" },
  { label: "Morno", tone: "warm" },
  { label: "Quente", tone: "hot" },
];

export function initialsOf(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function OwnerAvatar({ name, className }: { name: string | null | undefined; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary",
        className,
      )}
      aria-hidden
    >
      {initialsOf(name)}
    </span>
  );
}
