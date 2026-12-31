export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Roda automaticamente todo dia (ver vercel.json) só para o Supabase
 * nunca ficar 7 dias sem uso e pausar sozinho (plano gratuito). Não
 * faz nada além de uma leitura trivial no banco.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const db = supabaseAdmin();
  const { error } = await db.from("settings").select("id").eq("id", 1).single();

  if (error) {
    console.error("Keepalive falhou:", error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
