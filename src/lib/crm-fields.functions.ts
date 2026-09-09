import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Campos personalizados do CRM, por workspace. */

type Supa = { from: (table: string) => any };
type Ctx = { supabase: Supa; userId: string };

export const CRM_FIELD_TYPES = [
  { key: "text", label: "Texto" },
  { key: "long_text", label: "Texto longo" },
  { key: "number", label: "Número" },
  { key: "currency", label: "Moeda" },
  { key: "date", label: "Data" },
  { key: "datetime", label: "Data e hora" },
  { key: "phone", label: "Telefone" },
  { key: "email", label: "E-mail" },
  { key: "url", label: "URL" },
  { key: "select", label: "Seleção única" },
  { key: "multi_select", label: "Seleção múltipla" },
  { key: "checkbox", label: "Caixa de seleção" },
] as const;

export type CrmFieldType = (typeof CRM_FIELD_TYPES)[number]["key"];

const TYPE_KEYS = CRM_FIELD_TYPES.map((t) => t.key) as [CrmFieldType, ...CrmFieldType[]];

async function orgId(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Workspace não encontrado.");
  return data.organization_id as string;
}

export type CrmField = {
  id: string;
  name: string;
  type: CrmFieldType;
  options: string[];
  position: number;
  required: boolean;
  hidden: boolean;
};

export const listCrmFields = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const org = await orgId(supabase, userId);
    const { data, error } = await supabase
      .from("crm_custom_fields")
      .select("id, name, type, config, position, required, hidden")
      .eq("organization_id", org)
      .order("position");
    if (error) throw new Error(error.message);
    return ((data ?? []) as any[]).map<CrmField>((f) => ({
      id: f.id,
      name: f.name,
      type: f.type,
      options: Array.isArray(f.config?.options) ? (f.config.options as string[]) : [],
      position: f.position,
      required: f.required,
      hidden: f.hidden,
    }));
  });

const fieldInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  type: z.enum(TYPE_KEYS),
  options: z.array(z.string()).default([]),
  required: z.boolean().default(false),
  hidden: z.boolean().default(false),
});

export const saveCrmField = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => fieldInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const org = await orgId(supabase, userId);
    const payload = {
      organization_id: org,
      name: data.name.trim(),
      type: data.type,
      config: { options: data.options.filter((o) => o.trim().length > 0) },
      required: data.required,
      hidden: data.hidden,
    };

    if (data.id) {
      const { error } = await supabase
        .from("crm_custom_fields")
        .update(payload)
        .eq("id", data.id)
        .eq("organization_id", org);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }

    const { count } = await supabase
      .from("crm_custom_fields")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org);

    const { data: row, error } = await supabase
      .from("crm_custom_fields")
      .insert({ ...payload, position: count ?? 0 })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id as string };
  });

export const deleteCrmField = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const org = await orgId(supabase, userId);
    const { error } = await supabase.from("crm_custom_fields").delete().eq("id", data.id).eq("organization_id", org);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reorderCrmFields = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ ids: z.array(z.string().uuid()) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const org = await orgId(supabase, userId);
    for (let i = 0; i < data.ids.length; i += 1) {
      await supabase
        .from("crm_custom_fields")
        .update({ position: i })
        .eq("id", data.ids[i])
        .eq("organization_id", org);
    }
    return { ok: true };
  });
