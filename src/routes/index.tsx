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
        {`ETAPA 6 — WHATSAPP TEXTO E VARIÁVEIS DINÂMICAS

Agora implemente completamente o node:

WhatsApp — Texto

Esse será o principal tipo de mensagem das automações.

================================

EDITOR

================================

Quando o usuário selecionar o node WhatsApp — Texto, abrir o painel lateral.

Mostrar:

"Enviar mensagem pelo WhatsApp"

Campo:

Mensagem

Textarea grande.

Exemplo:

Olá {{nome}}, tudo bem?

Vi que você demonstrou interesse em nossa solução.

Podemos conversar?

================================

VARIÁVEIS

================================

Adicionar botão:

"+ Inserir variável"

Ao clicar, mostrar catálogo de variáveis.

Categorias:

LEAD

- {{nome}}

- {{telefone}}

- {{email}}

- {{empresa}}

- {{cidade}}

COMERCIAL

- {{responsavel}}

- {{pipeline}}

- {{etapa}}

- {{score}}

AGENDAMENTO

- {{data_reuniao}}

- {{hora_reuniao}}

- {{link_reuniao}}

SISTEMA

- {{data_atual}}

- {{hora_atual}}

IMPORTANTE:

Não inserir valores fixos no banco.

A mensagem deve armazenar os placeholders.

Exemplo:

"Olá {{nome}}"

Somente durante a execução futura o sistema deverá transformar:

{{nome}}

em:

"João"

================================

PREVIEW

================================

Mostrar uma prévia visual:

"Prévia da mensagem"

Exemplo:

Olá João, tudo bem?

Use dados de exemplo somente para preview.

Deixar claramente separado do conteúdo real.

================================

VALIDAÇÃO

================================

Impedir salvar uma mensagem completamente vazia.

Permitir emojis.

Permitir quebras de linha.

Preservar formatação básica de texto.

Não modificar automaticamente o conteúdo digitado.

Não remover variáveis válidas.

Caso exista uma variável inválida:

mostrar aviso.

Exemplo:

"Variável não reconhecida: {{nome_cliente}}"

Não bloquear necessariamente o rascunho, mas impedir ativação se a variável for realmente inválida.

================================

CONTADOR

================================

Mostrar contador de caracteres.

Não impor um limite artificial menor que o suportado pela API.

================================

IMPORTANTE

Salvar a configuração na automation_step.

Não enviar mensagem.

Não chamar API.

Não criar execução.

Apenas salvar a configuração do node.`}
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
