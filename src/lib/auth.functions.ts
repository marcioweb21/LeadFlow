import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export const signInWithPassword = createServerFn({ method: "POST" })
  .validator((input) =>
    z.object({ email: z.string().email(), password: z.string().min(6) }).parse(input),
  )
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Serviço de autenticação não configurado");

    const client = createClient(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data: result, error } = await client.auth.signInWithPassword(data);
    if (error) throw new Error(error.message);
    if (!result.session || !result.user) throw new Error("Não foi possível iniciar a sessão");

    return {
      session: {
        access_token: result.session.access_token,
        refresh_token: result.session.refresh_token,
        expires_at: result.session.expires_at,
        expires_in: result.session.expires_in,
        token_type: result.session.token_type,
        user: {
          id: result.user.id,
          email: result.user.email,
        },
      },
    };
  });