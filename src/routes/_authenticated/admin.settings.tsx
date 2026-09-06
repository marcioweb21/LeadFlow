import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({
    meta: [
      { title: "Configurações da plataforma — Lead Flow" },
      { name: "description", content: "Regras de isolamento, acesso e segurança da plataforma Lead Flow." },
      { property: "og:title", content: "Configurações da plataforma — Lead Flow" },
      { property: "og:description", content: "Como o Lead Flow separa clientes, acessos e dados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminSettings,
});

const RULES = [
  "Cada pessoa pertence a exatamente um workspace; o banco impede uma segunda associação ativa.",
  "Todos os dados operacionais são filtrados pelo workspace da pessoa logada, direto no banco.",
  "Somente administradores da plataforma enxergam esta área; a verificação acontece no servidor.",
  "Excluir um workspace apaga em definitivo todos os dados ligados a ele e exige digitar o nome exato.",
  "Convites só valem para o e-mail convidado e expiram automaticamente.",
];

function AdminSettings() {
  return (
    <AdminShell title="Configurações" subtitle="Regras que valem para toda a plataforma">
      <div className="max-w-2xl rounded-xl border border-white/10 bg-white/5 p-5">
        <h2 className="text-sm font-medium">Isolamento e segurança</h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-300">
          {RULES.map((rule) => (
            <li key={rule} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              {rule}
            </li>
          ))}
        </ul>
      </div>
    </AdminShell>
  );
}
