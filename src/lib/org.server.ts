import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { DEFAULT_STAGES, DEFAULT_LOSS_REASONS } from "@/lib/pipeline-config";

function minutesFromNow(min: number) {
  return new Date(Date.now() + min * 60 * 1000).toISOString();
}

function slugify(name: string, id: string) {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "workspace"}-${id.replace(/-/g, "").slice(0, 6)}`;
}

export async function createOrganizationForUser(
  userId: string,
  orgName: string,
  fullName?: string,
  options: { setActive?: boolean } = { setActive: true },
) {
  const { data: org, error: orgError } = await supabaseAdmin
    .from("organizations")
    .insert({ name: orgName, created_by: userId, slug: `tmp-${crypto.randomUUID().slice(0, 12)}` })
    .select("id, name")
    .single();
  if (orgError || !org) throw new Error(orgError?.message ?? "Falha ao criar organização");

  await supabaseAdmin.from("organizations").update({ slug: slugify(orgName, org.id) }).eq("id", org.id);

  // Membership é a fonte de verdade do acesso; o perfil apenas aponta o workspace ativo.
  await supabaseAdmin
    .from("workspace_members")
    .upsert({ organization_id: org.id, user_id: userId, role: "owner", status: "active" }, { onConflict: "organization_id,user_id" });

  // Garante o perfil sem apagar o nome de quem já tem conta.
  await supabaseAdmin
    .from("profiles")
    .upsert(fullName ? { id: userId, full_name: fullName } : { id: userId }, { onConflict: "id" });
  if (options.setActive !== false) {
    await supabaseAdmin.from("profiles").update({ organization_id: org.id }).eq("id", userId);
  }
  await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: userId, organization_id: org.id, role: "admin" }, { onConflict: "user_id,organization_id,role" });


  const { data: pipeline } = await supabaseAdmin
    .from("pipelines")
    .insert({ organization_id: org.id, name: "Pipeline comercial", is_default: true })
    .select("id")
    .single();

  const pipelineId = pipeline!.id;
  await supabaseAdmin.from("pipeline_stages").insert(
    DEFAULT_STAGES.map((s, i) => ({
      organization_id: org.id,
      pipeline_id: pipelineId,
      name: s.name,
      key: s.key,
      color: s.color,
      position: i,
    })),
  );
  await supabaseAdmin
    .from("loss_reasons")
    .insert(DEFAULT_LOSS_REASONS.map((name) => ({ organization_id: org.id, name })));

  return { orgId: org.id, pipelineId };
}

export async function seedDemoData(orgId: string, pipelineId: string, userId: string) {
  const { data: stages } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id, key")
    .eq("pipeline_id", pipelineId);
  const stageId = (key: string) => stages?.find((s) => s.key === key)?.id ?? null;

  const slug = `diagnostico-comercial-${Math.random().toString(36).slice(2, 7)}`;
  const { data: quiz } = await supabaseAdmin
    .from("quizzes")
    .insert({
      organization_id: orgId,
      name: "Diagnóstico comercial (demo)",
      description: "Quiz de qualificação para leads de tráfego pago.",
      slug,
      status: "published",
      is_demo: true,
    })
    .select("id")
    .single();

  const quizId = quiz!.id;
  const questions = [
    { type: "name", label: "Qual o seu nome?", field_key: "name", required: true, position: 0 },
    { type: "whatsapp", label: "Qual o seu WhatsApp?", field_key: "whatsapp", required: true, position: 1 },
    { type: "email", label: "Qual o seu melhor e-mail?", field_key: "email", required: true, position: 2 },
    { type: "company", label: "Qual o nome da sua empresa?", field_key: "company", required: false, position: 3 },
    { type: "single_choice", label: "Qual o faturamento mensal da empresa?", field_key: "faturamento", required: true, position: 4 },
    { type: "single_choice", label: "Já investe em anúncios?", field_key: "investe", required: true, position: 5 },
  ];
  const { data: inserted } = await supabaseAdmin
    .from("quiz_questions")
    .insert(questions.map((q) => ({ ...q, organization_id: orgId, quiz_id: quizId })))
    .select("id, field_key");

  const q1 = inserted?.find((q) => q.field_key === "faturamento")?.id;
  const q2 = inserted?.find((q) => q.field_key === "investe")?.id;
  if (q1) {
    await supabaseAdmin.from("quiz_options").insert([
      { organization_id: orgId, question_id: q1, label: "Até R$10.000", value: "0-10k", score: 1, position: 0 },
      { organization_id: orgId, question_id: q1, label: "R$10.000 – R$30.000", value: "10-30k", score: 2, position: 1 },
      { organization_id: orgId, question_id: q1, label: "R$30.000 – R$50.000", value: "30-50k", score: 3, position: 2 },
      { organization_id: orgId, question_id: q1, label: "Acima de R$50.000", value: "50k+", score: 5, position: 3 },
    ]);
  }
  if (q2) {
    await supabaseAdmin.from("quiz_options").insert([
      { organization_id: orgId, question_id: q2, label: "Sim", value: "sim", score: 5, position: 0 },
      { organization_id: orgId, question_id: q2, label: "Não", value: "nao", score: 1, position: 1 },
    ]);
  }

  const demoLeads = [
    { name: "João Silva", company: "XYZ Digital", stage: "agendado", score: 10, source: "Meta Ads", next: "🔔 Enviar lembrete", due: 45, meeting: 240 },
    { name: "Maria Souza", company: "Souza Consultoria", stage: "confirmado", score: 11, source: "Meta Ads", next: "📲 Confirmar reunião", due: -60, meeting: 60 * 26 },
    { name: "Pedro Santos", company: "Loja Prime", stage: "entrada", score: 4, source: "Google Ads", next: "📲 Entrar em contato", due: -20, meeting: null },
    { name: "Carla Dias", company: "Studio CD", stage: "em_contato", score: 6, source: "Instagram", next: "📲 Fazer follow-up", due: 180, meeting: null },
    { name: "Lucas Moreira", company: "Moreira Fitness", stage: "proposta", score: 12, source: "Meta Ads", next: "📲 Follow-up da proposta", due: 60 * 5, meeting: null },
    { name: "Fernanda Lima", company: "Clínica Lima", stage: "negociacao", score: 13, source: "Indicação", next: "🤝 Avançar negociação", due: 60 * 20, meeting: null },
    { name: "Rafael Costa", company: "Costa Imóveis", stage: "ganho", score: 14, source: "Meta Ads", next: null, due: null, meeting: null },
    { name: "Bianca Rocha", company: "Rocha Pet", stage: "no_show", score: 7, source: "TikTok", next: "📲 Remarcar reunião", due: -240, meeting: null },
  ];

  for (const [i, l] of demoLeads.entries()) {
    const { data: lead } = await supabaseAdmin
      .from("leads")
      .insert({
        organization_id: orgId,
        pipeline_id: pipelineId,
        stage_id: stageId(l.stage),
        quiz_id: quizId,
        owner_id: userId,
        name: l.name,
        company: l.company,
        whatsapp: `+55 11 9${String(80000000 + i * 1111)}`,
        email: `${l.name.split(" ")[0]!.toLowerCase()}@exemplo.com`,
        source: l.source,
        score: l.score,
        classification: l.score >= 11 ? "Altamente qualificado" : l.score >= 6 ? "Potencial" : "Não qualificado",
        next_action: l.next,
        next_action_at: l.due === null ? null : minutesFromNow(l.due),
        meeting_at: l.meeting === null ? null : minutesFromNow(l.meeting),
        deal_value: l.stage === "ganho" ? 8500 : l.stage === "proposta" || l.stage === "negociacao" ? 6000 : null,
        utm_source: l.source.toLowerCase().includes("meta") ? "facebook" : "google",
        utm_medium: "cpc",
        utm_campaign: "campanha-demo",
        is_demo: true,
      })
      .select("id")
      .single();

    if (!lead) continue;
    await supabaseAdmin.from("activities").insert([
      { organization_id: orgId, lead_id: lead.id, type: "lead_created", title: "Lead entrou pelo quiz", description: "Dados de demonstração" },
      { organization_id: orgId, lead_id: lead.id, type: "stage_changed", title: `Movido para ${l.stage}` },
    ]);
    if (l.next && l.due !== null) {
      await supabaseAdmin.from("tasks").insert({
        organization_id: orgId,
        lead_id: lead.id,
        assigned_to: userId,
        title: l.next.replace(/^\S+\s/, ""),
        type: "follow_up",
        due_at: minutesFromNow(l.due),
        is_demo: true,
      });
    }
  }
}

export async function clearDemo(orgId: string) {
  await supabaseAdmin.from("tasks").delete().eq("organization_id", orgId).eq("is_demo", true);
  await supabaseAdmin.from("leads").delete().eq("organization_id", orgId).eq("is_demo", true);
  await supabaseAdmin.from("quizzes").delete().eq("organization_id", orgId).eq("is_demo", true);
}
