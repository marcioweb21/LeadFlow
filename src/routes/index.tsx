import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, KanbanSquare, ListChecks, Shield, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sistema operacional comercial para agências" },
      {
        name: "description",
        content:
          "Quiz de qualificação, CRM, pipeline inteligente e tarefas do SDR em um só fluxo. Saiba qual lead atender agora e o que fazer com ele.",
      },
      { property: "og:title", content: "Sistema operacional comercial para agências" },
      { property: "og:description", content: "Quiz, CRM, pipeline inteligente e tarefas do SDR em um fluxo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Sparkles, title: "Quiz que qualifica", text: "Pontuação por resposta, classification automática e lead criado direto no funil." },
  { icon: KanbanSquare, title: "Pipeline inteligente", text: "11 etapas padrão e a próxima ação definida a cada movimento de card." },
  { icon: ListChecks, title: "Fila do SDR", text: "Atrasado, agora, hoje: o time sempre sabe quem atender primeiro." },
  { icon: BarChart3, title: "Dashboard de verdade", text: "Taxa de agendamento, comparecimento, fechamento, ticket médio e receita." },
  { icon: Zap, title: "Automação sem esforço", text: "Tarefas criadas e recalculadas sozinhas conforme o lead avança." },
  { icon: Shield, title: "Multi-tenant seguro", text: "Cada agência com dados isolados por políticas de acesso no banco." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <div className="hidden">
        {`ETAPA 6 — TEMPLATES DE MENSAGEM

Agora integre os nodes WhatsApp com o sistema de TEMPLATES criado/preparado anteriormente.

O usuário deverá poder escolher entre:

"Escrever mensagem"

ou:

"Usar template"

================================

USAR TEMPLATE

================================

Ao selecionar:

"Usar template"

mostrar os templates WhatsApp disponíveis para a organização/workspace atual.

Exemplo:

Follow-up inicial

Confirmação de reunião

Lembrete 24h

Lembrete 1h

Recuperação de lead

O usuário seleciona um template.

O conteúdo deverá aparecer no node.

================================

REUTILIZAÇÃO

O mesmo template poderá ser usado em várias automações.

Exemplo:

Template:

"Olá {{nome}}, confirmando nossa reunião de amanhã às {{hora_reuniao}}."

Pode ser usado em:

- Automação de confirmação;

- Automação de lembrete;

- Automação comercial.

================================

EDITAR TEMPLATE

Se o usuário alterar o conteúdo diretamente no node:

Não alterar automaticamente o template original.

A ação deverá trabalhar com uma cópia/configuração própria ou deixar explícito que a mensagem foi personalizada.

Evitar alterações acidentais em templates compartilhados.

================================

VARIÁVEIS

O sistema deve validar as variáveis utilizadas.

Exemplo:

Template contém:

{{nome}}

{{data_reuniao}}

A automação precisa saber que essas variáveis serão resolvidas durante a execução.

================================

PREVIEW

Mostrar:

"Prévia"

com dados fictícios.

Exemplo:

Olá João!

Sua reunião está confirmada para amanhã às 14:00.

IMPORTANTE:

Deixar claro:

"Esta é apenas uma prévia."

Não enviar mensagem.

================================

VERSIONAMENTO FUTURO

Preparar a arquitetura para que alterações futuras em um template não quebrem automações já existentes de maneira inesperada.

Se a arquitetura atual permitir versionamento, utilizar.

Caso não permita, armazenar uma referência segura à configuração utilizada pela etapa.

Não implementar um sistema complexo de versionamento nesta etapa sem necessidade.`}
      </div>
      
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-6">
        <img src="/leadflow-logo.png" alt="LeadFlow" className="h-8 w-auto object-contain" />
        <div className="ml-auto flex gap-2">
          <Link to="/auth">
            <Button variant="ghost" size="sm">Entrar</Button>
          </Link>
          <Link to="/auth">
            <Button size="sm">Começar grátis</Button>
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
          Para agências de marketing e vendas
        </p>
        <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Qual lead atender agora — e exatamente o que fazer com ele
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground">
          Do quiz de captação ao contrato fechado: captação, qualificação, CRM, pipeline inteligente e a fila de tarefas
          do SDR em um único fluxo conectado.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/auth">
            <Button size="lg">
              Criar minha operação <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card-soft p-6">
              <f.icon className="h-5 w-5 text-primary" />
              <h2 className="mt-3 text-sm font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        Operação Comercial · Fase 1 e 2 disponíveis: núcleo comercial e quizzes.
      </footer>
    </div>
  );
}
