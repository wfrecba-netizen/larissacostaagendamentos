export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

// Lista pública dos serviços ativos (usada pela página de agendamento).
export async function GET() {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("services")
    .select("id, name, description, duration_minutes, price_cents")
    .eq("active", true)
    .order("position", { ascending: true });

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao buscar serviços" }, { status: 500 });
  }

  return NextResponse.json({ services: data });
}
