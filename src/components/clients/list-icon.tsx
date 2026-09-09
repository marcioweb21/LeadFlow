import {
  BarChart3,
  Camera,
  FileText,
  Layers,
  Megaphone,
  Palette,
  PenLine,
  Star,
  Target,
  Video,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  Layers,
  Palette,
  PenLine,
  BarChart3,
  Video,
  FileText,
  Target,
  Camera,
  Megaphone,
  Sparkles: Star,
};

/** Ícone da lista, renderizado com a cor definida pelo gestor. */
type ListIconProps = { name?: string | null | undefined; color?: string | null | undefined; className?: string | undefined };

export function ListIcon({ name, color, className }: ListIconProps) {
  const Icon = ICONS[name ?? "Layers"] ?? Layers;
  return <Icon className={cn("h-4 w-4 shrink-0", className)} style={color ? { color } : undefined} />;
}
