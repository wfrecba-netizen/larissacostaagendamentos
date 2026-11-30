export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/requireAdmin";

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const db = supabaseAdmin();
  const { data, error } = await db.from("services").select("*").order("position");

  if (error) {
    return NextResponse.json({ error: "Erro ao buscar serviços" }, { status: 500 });
  }

  return NextResponse.json({ services: data });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const { name, description, duration_minutes, price_cents, position } = body ?? {};

  if (!name?.trim() || !duration_minutes || price_cents == null) {
    return NextResponse.json({ error: "Preencha nome, duração e preço." }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data, error } = await db
    .from("services")
    .insert({
      name: name.trim(),
      description: description?.trim() || null,
      duration_minutes,
      price_cents,
      position: position ?? 0
    })
    .select()
    .single();

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao criar serviço" }, { status: 500 });
  }

  return NextResponse.json({ service: data });
}
