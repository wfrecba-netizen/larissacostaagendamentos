import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a service_role key: só deve ser usado em código que roda
 * no servidor (API routes), nunca enviado ao navegador. Ele ignora RLS,
 * então toda regra de permissão deve ser garantida aqui no código.
 */
export function supabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY não configurados no .env"
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false }
  });
}
