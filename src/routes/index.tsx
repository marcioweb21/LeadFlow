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
        {`ETAPA 5 — VALIDAÇÃO COMPLETA DO CONSTRUTOR VISUAL

Agora faça uma validação completa do CONSTRUTOR VISUAL DE AUTOMAÇÕES.

O objetivo é garantir que o usuário consegue criar um fluxo visual consistente e que esse fluxo está corretamente persistido no banco.

================================

TESTE 1 — FLUXO SIMPLES

================================

Criar:

Gatilho

↓

Aguardar 5 minutos

↓

WhatsApp

Salvar.

Recarregar.

Resultado:

Fluxo permanece exatamente igual.

================================

TESTE 2 — FLUXO COM VÁRIAS ETAPAS

================================

Criar:

Gatilho

↓

Aguardar

↓

WhatsApp

↓

Aguardar

↓

WhatsApp

↓

Encerrar

Validar todas as conexões.

================================

TESTE 3 — CONDIÇÃO

================================

Criar:

Gatilho

↓

WhatsApp

↓

Condição

SIM → WhatsApp

NÃO → Aguardar → WhatsApp

Validar:

- saída SIM;

- saída NÃO;

- conexões;

- persistência.

================================

TESTE 4 — REORDENAÇÃO VISUAL

================================

Mover nodes.

Salvar.

Recarregar.

Resultado:

As posições permanecem.

A lógica permanece.

================================

TESTE 5 — EXCLUSÃO

================================

Excluir um node intermediário.

Resultado:

Node removido.

Conexões relacionadas removidas.

Nenhum registro órfão.

================================

TESTE 6 — CONFIGURAÇÃO

================================

Editar:

- delay;

- mensagem;

- condição;

- pipeline;

- tag;

- responsável.

Salvar.

Recarregar.

Resultado:

Configurações preservadas.

================================

TESTE 7 — DUPLICIDADE

================================

Clicar rapidamente duas vezes em:

"Adicionar etapa"

Resultado:

Não criar duplicação inesperada.

================================

TESTE 8 — SEGURANÇA

================================

Usuário da organização A tenta acessar uma automação da organização B.

Resultado:

Acesso bloqueado.

================================

TESTE 9 — AUTOMAÇÃO VAZIA

================================

Abrir automação sem etapas.

Resultado:

Mostrar:

"Seu fluxo ainda está vazio."

Botão:

"+ Adicionar etapa"

================================

TESTE 10 — REGRESSÃO

================================

Verificar:

- Leads

- Pipeline

- Conversas

- WhatsApp

- Agendamentos

- Tarefas

- Dashboard

- Configurações

Nada deve ser quebrado.

================================

IMPORTANTE

AINDA NÃO IMPLEMENTAR:

- execução real;

- envio real de WhatsApp;

- delays reais;

- workers;

- cron;

- filas;

- condições executadas;

- regras de saída;

- cancelamento automático;

- inscrição automática de leads.

Esses recursos serão implementados posteriormente.

O resultado final desta etapa deve ser:

GATILHO

↓

NODES

↓

CONEXÕES

↓

CONDIÇÕES

↓

FLUXO SALVO

O usuário deve conseguir construir visualmente uma automação completa, salvar e editar o fluxo.

A próxima etapa será responsável por transformar os nodes de WhatsApp em ações reais.`}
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
