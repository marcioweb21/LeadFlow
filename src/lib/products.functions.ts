import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Produtos e serviços do workspace. Isolados por `organization_id` (RLS),
 * disponíveis para uso futuro em propostas, contratos, vendas e financeiro.
 */

type Supa = { from: (table: string) => any };
type Ctx = { supabase: Supa; userId: string };

async function orgId(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Workspace não encontrado.");
  return data.organization_id as string;
}

export type ProductRow = {
  id: string;
  name: string;
  kind: "product" | "service";
  category: string | null;
  code: string | null;
  price: number | null;
  cost: number | null;
  description: string | null;
  imageUrl: string | null;
  active: boolean;
};

export const listProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const org = await orgId(supabase, userId);
    const { data, error } = await supabase
      .from("products")
      .select("id, name, kind, category, code, price, cost, description, image_url, active")
      .eq("organization_id", org)
      .order("name");
    if (error) throw new Error(error.message);
    return ((data ?? []) as any[]).map<ProductRow>((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      category: p.category,
      code: p.code,
      price: p.price === null ? null : Number(p.price),
      cost: p.cost === null ? null : Number(p.cost),
      description: p.description,
      imageUrl: p.image_url,
      active: p.active,
    }));
  });

const productInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2),
  kind: z.enum(["product", "service"]).default("service"),
  category: z.string().optional(),
  code: z.string().optional(),
  price: z.number().nullable().optional(),
  cost: z.number().nullable().optional(),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  active: z.boolean().default(true),
});

export const saveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => productInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const org = await orgId(supabase, userId);
    const payload = {
      organization_id: org,
      name: data.name.trim(),
      kind: data.kind,
      category: data.category?.trim() || null,
      code: data.code?.trim() || null,
      price: data.price ?? null,
      cost: data.cost ?? null,
      description: data.description?.trim() || null,
      image_url: data.imageUrl?.trim() || null,
      active: data.active,
    };

    if (data.id) {
      const { error } = await supabase.from("products").update(payload).eq("id", data.id).eq("organization_id", org);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }

    const { data: row, error } = await supabase.from("products").insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    return { id: row.id as string };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const org = await orgId(supabase, userId);
    const { error } = await supabase.from("products").delete().eq("id", data.id).eq("organization_id", org);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
