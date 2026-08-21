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
        {`Agora prepare a estrutura de mensagens que será utilizada pelas automações.

IMPORTANTE:

Antes de criar uma tabela nova, verifique se o CRM já possui uma estrutura adequada de templates de mensagens.

Se já existir, reutilize-a.

O objetivo é NÃO duplicar o sistema de mensagens que já existe no CRM.

Precisamos separar:

AUTOMAÇÃO
↓
ETAPA
↓
TEMPLATE DE MENSAGEM
↓
ENVIO

Uma mensagem não deve ficar obrigatoriamente escrita diretamente dentro da automação.

Queremos permitir que um mesmo template seja reutilizado por várias automações.

Exemplo:

Template:

"Olá {{nome}}, tudo bem?"

Pode ser utilizado em:

Follow-up 1;

Follow-up 2;

recuperação de leads;

outras automações.

A estrutura de templates deverá suportar, quando aplicável:

id

organization_id / workspace_id

name

channel

message_type

content

media_url

variables

created_by

created_at

updated_at

is_active

O channel deverá permitir futuramente:

whatsapp

O message_type deverá permitir:

text

audio

image

video

file

link

Não é necessário implementar todos os tipos agora, mas a estrutura precisa ser extensível.

Prepare suporte para variáveis dinâmicas, como:

{{nome}}
{{telefone}}
{{empresa}}
{{responsavel}}
{{data_reuniao}}
{{hora_reuniao}}
{{link_reuniao}}

IMPORTANTE:

Não hardcode essas variáveis na interface.

A estrutura deverá permitir que o sistema tenha um catálogo de variáveis disponíveis posteriormente.

Também mantenha compatibilidade com a API de WhatsApp que já está conectada ao CRM.

NÃO altere a integração atual do WhatsApp.

NÃO envie nenhuma mensagem nesta etapa.

NÃO implemente ainda o editor de templates.

Estamos apenas preparando a arquitetura de dados para que a etapa de WhatsApp das automações possa reutilizar mensagens de forma segura.

Garanta isolamento por organização/workspace.

Uma empresa não pode utilizar templates pertencentes a outra empresa.`}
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
