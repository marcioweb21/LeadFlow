import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Pausa, retoma, encerra ou reinicia as automações de um lead. */
export async function controlLeadRuns(
  orgId: string,
  leadId: string,
  action: "pause" | "resume" | "cancel" | "restart",
  userId: string | null,
) {
  const engine = await import("@/lib/automation/engine.server");

  if (action === "pause") {
    await engine.pauseRunsForLead(orgId, leadId, "manual_sdr", userId);
    return { ok: true };
  }

  const { data: runs } = await supabaseAdmin
    .from("automation_runs")
    .select("id, status, flow_id")
    .eq("organization_id", orgId)
    .eq("lead_id", leadId)
    .in("status", action === "restart" ? ["active", "paused", "completed", "cancelled"] : ["paused", "active"]);

  for (const run of runs ?? []) {
    if (action === "resume" && run.status === "paused") await engine.resumeRun(orgId, run.id);
    if (action === "cancel" && run.status !== "cancelled") await engine.cancelRun(orgId, run.id, userId);
  }

  if (action === "restart") {
    for (const run of runs ?? []) {
      if (run.status === "active" || run.status === "paused") await engine.cancelRun(orgId, run.id, userId, "Reiniciada");
    }
    const { data: lead } = await supabaseAdmin
      .from("leads")
      .select("stage_id, pipeline_stages(key)")
      .eq("id", leadId)
      .maybeSingle();
    if (lead?.stage_id) {
      await supabaseAdmin
        .from("automation_runs")
        .delete()
        .eq("organization_id", orgId)
        .eq("lead_id", leadId)
        .in("status", ["completed", "cancelled"]);
      await engine.triggerAutomation(orgId, "stage_entered", {
        leadId,
        stageId: lead.stage_id,
        stageKey: (lead as any)?.pipeline_stages?.key ?? null,
      });
    }
  }

  return { ok: true };
}
