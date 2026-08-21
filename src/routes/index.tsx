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
        {`ETAPA 6 — ARQUITETURA DAS AÇÕES WHATSAPP

Agora vamos implementar a estrutura completa das AÇÕES DE WHATSAPP dentro do construtor visual de automações.

IMPORTANTE:

O CRM já possui WhatsApp conectado via API.

NÃO recrie a integração.

NÃO substitua a API existente.

NÃO altere o sistema atual de conversas.

NÃO altere o envio manual de mensagens.

As automações deverão utilizar a mesma infraestrutura de WhatsApp já existente.

A estrutura deverá ser:

AUTOMAÇÃO

↓

ETAPA

↓

AÇÃO WHATSAPP

↓

CONFIGURAÇÃO

↓

EXECUÇÃO FUTURA

↓

API WHATSAPP

Nesta etapa vamos configurar as ações.

O envio automático real será ativado posteriormente pelo motor de execução.

================================

TIPOS DE AÇÃO

================================

Preparar os seguintes tipos:

whatsapp_message

whatsapp_audio

whatsapp_image

whatsapp_video

whatsapp_file

Cada tipo deverá possuir sua própria configuração.

A configuração deve ficar armazenada na configuration da automation_step ou estrutura equivalente criada anteriormente.

================================

ESTRUTURA COMUM

================================

Toda ação WhatsApp deverá poder armazenar:

- tipo da mensagem;

- número/origem do envio;

- destinatário;

- conteúdo;

- template;

- mídia;

- variáveis;

- configurações adicionais.

O destinatário deverá ser derivado do lead da execução.

Não permitir que o usuário digite manualmente o telefone do lead como configuração padrão da automação.

O sistema deverá utilizar o telefone associado ao lead.

================================

PREPARAÇÃO PARA EXECUÇÃO

================================

Cada ação deverá possuir informações suficientes para que futuramente o motor saiba:

"Qual número deve enviar?"

"Para qual lead?"

"Qual conteúdo deve enviar?"

"Qual tipo de mídia?"

"Qual template?"

"Quais variáveis precisam ser substituídas?"

Ainda NÃO executar o envio automaticamente.

Não chamar a API durante o carregamento ou edição do fluxo.

A API só deverá ser chamada posteriormente pelo executor.

================================

IMPORTANTE

================================

Nenhuma alteração administrativa no CRM deve enviar uma mensagem.

Editar uma automação:

NÃO envia mensagem.

Salvar uma automação:

NÃO envia mensagem.

Abrir uma automação:

NÃO envia mensagem.

Mover um node:

NÃO envia mensagem.

Somente o futuro motor de execução poderá chamar a API de envio.`}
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
