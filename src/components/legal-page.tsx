import { Link } from "@tanstack/react-router";

/** Moldura simples para páginas públicas de texto (privacidade, termos). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Link to="/auth">
          <img src="/leadflow-logo.png" alt="LeadFlow" className="h-8 w-auto object-contain" />
        </Link>
        <h1 className="mt-8 text-2xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Atualizado em {updated}</p>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-foreground/90 [&_a]:text-primary [&_a]:underline [&_h2]:mt-8 [&_h2]:text-base [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
          {children}
        </div>
      </div>
    </div>
  );
}
