import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Pixel ID público de UM workspace (fonte única: Integrações → Meta do workspace).
 * O workspace é obrigatório: nunca cai para o pixel de outro workspace.
 * Nunca retorna access token.
 */
export const getSitePixelId = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ workspaceId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("integrations")
      .select("config, is_active")
      .eq("provider", "meta")
      .eq("is_active", true)
      .eq("organization_id", data.workspaceId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const config = (row?.config ?? {}) as Record<string, string>;
    return { pixelId: (config["pixel_id"] ?? "").trim() || null };
  });
