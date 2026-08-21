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
        {`Agora implemente os gatilhos relacionados ao WHATSAPP.

O CRM já possui WhatsApp conectado via API.

NÃO recrie a integração.

NÃO substitua a API existente.

O sistema de automações deverá apenas consumir os eventos já disponíveis na arquitetura do CRM.

Disponibilizar:

1. Mensagem recebida

trigger_type:

whatsapp_message_received

Descrição:

"Inicia quando o lead envia uma mensagem."

2. Lead respondeu

trigger_type:

lead_replied

Descrição:

"Inicia quando o lead responde a uma mensagem/conversa."

Esse gatilho deverá ser preparado para futuramente identificar:

conversa;

lead;

mensagem;

número WhatsApp;

responsável.

3. Lead sem resposta

trigger_type:

lead_no_response

Descrição:

"Inicia quando o lead não responde durante determinado período."

Configuração:

Tempo sem resposta.

Exemplos:

5 minutos
30 minutos
2 horas
1 dia
3 dias
7 dias

Permitir configuração personalizada.

Estrutura conceitual:

{
"amount": 1,
"unit": "day"
}

IMPORTANTE:

Neste momento NÃO implementar o timer real.

O objetivo é apenas armazenar corretamente a configuração.

Também preparar a possibilidade de futuramente verificar:

última mensagem enviada;

última mensagem recebida;

quem enviou a última mensagem;

conversa aberta;

conversa encerrada.

Isso será usado pelo motor de execução posteriormente.

Segurança

O gatilho só poderá observar eventos pertencentes à organização/workspace da automação.

Não permitir que eventos de outro cliente iniciem uma automação.

Regra importante

Uma alteração administrativa feita dentro do CRM NÃO deve ser interpretada automaticamente como resposta do lead.

Exemplo:

Usuário abre conversa.
Usuário edita lead.
Usuário muda etapa.

Essas ações não devem disparar:

whatsapp_message_received

ou:

lead_replied

a menos que exista realmente uma mensagem recebida do lead.

NÃO enviar nenhuma mensagem nesta etapa.

Ao finalizar, validar a configuração dos três gatilhos.` + " (on element 'body' at '/src/routes/index.tsx:1') (on element \"body\" at \"src/routes/index.tsx:1\")"}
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
