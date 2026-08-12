import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, email, organization_id")
      .eq("id", userId)
      .maybeSingle();

    if (!profile?.organization_id) {
      return { profile: profile ?? null, organization: null, role: null, members: [], stages: [], pipelineId: null };
    }

    const [{ data: organization }, { data: roles }, { data: members }, { data: pipeline }] = await Promise.all([
      supabase.from("organizations").select("id, name, logo_url").eq("id", profile.organization_id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("profiles").select("id, full_name, email").eq("organization_id", profile.organization_id),
      supabase.from("pipelines").select("id").eq("organization_id", profile.organization_id).eq("is_default", true).maybeSingle(),
    ]);

    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, name, key, color, position")
      .eq("organization_id", profile.organization_id)
      .order("position");

    return {
      profile,
      organization: organization ?? null,
      role: roles?.[0]?.role ?? null,
      members: members ?? [],
      stages: stages ?? [],
      pipelineId: pipeline?.id ?? null,
    };
  });

export const bootstrapOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ name: z.string().min(2), fullName: z.string().optional(), seedDemo: z.boolean().default(true) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    if (existing?.organization_id) return { orgId: existing.organization_id, created: false };

    const { createOrganizationForUser, seedDemoData } = await import("@/lib/org.server");
    const { orgId, pipelineId } = await createOrganizationForUser(userId, data.name, data.fullName);
    if (data.seedDemo) await seedDemoData(orgId, pipelineId, userId);
    return { orgId, created: true };
  });

export const clearDemoData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores podem limpar os dados de demonstração");
    const { clearDemo } = await import("@/lib/org.server");
    await clearDemo(profile.organization_id);
    return { ok: true };
  });

export const updateOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().min(2) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");
    const { error } = await supabase.from("organizations").update({ name: data.name }).eq("id", profile.organization_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
