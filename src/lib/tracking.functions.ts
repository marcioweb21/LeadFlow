import { createServerFn } from "@tanstack/react-start";

/**
 * Pixel ID público da organização (fonte única: Integrações → Meta).
 * Usado pelas páginas públicas que não pertencem a um quiz/agenda específico.
 * Nunca retorna access token.
 */
export const getSitePixelId = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("integrations")
    .select("config, is_active")
    .eq("provider", "meta")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const config = (data?.config ?? {}) as Record<string, string>;
  return { pixelId: (config["pixel_id"] ?? "").trim() || null };
});
