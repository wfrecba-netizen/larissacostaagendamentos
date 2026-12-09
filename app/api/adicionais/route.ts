export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

// Lista pública dos adicionais ativos (upsell no final do agendamento).
export async function GET() {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("addons")
    .select("id, name, description, duration_minutes, price_cents")
    .eq("active", true)
    .order("position", { ascending: true });

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao buscar adicionais" }, { status: 500 });
  }

  return NextResponse.json({ addons: data });
}
