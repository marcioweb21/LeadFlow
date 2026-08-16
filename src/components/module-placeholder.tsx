import { AppShell } from "@/components/app-shell";
import { Construction } from "lucide-react";

export function ModulePlaceholder({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <AppShell title={title} {...(subtitle ? { subtitle } : {})}>
      <div className="card-soft flex flex-col items-center justify-center gap-3 px-6 py-20 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Construction className="h-6 w-6" />
        </span>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          Este módulo ainda não tem funcionalidades implementadas. A navegação já está pronta para receber o conteúdo.
        </p>
      </div>
    </AppShell>
  );
}
