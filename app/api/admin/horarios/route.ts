export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/requireAdmin";

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const db = supabaseAdmin();
  const [{ data: hours }, { data: blocked }] = await Promise.all([
    db.from("business_hours").select("*").order("weekday"),
    db.from("blocked_dates").select("*").order("date")
  ]);

  return NextResponse.json({ businessHours: hours, blockedDates: blocked });
}

// Atualiza um dia da semana (horário de abertura/fechamento ou fechado).
export async function PATCH(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const { weekday, start_time, end_time, is_closed } = body ?? {};

  if (weekday == null) {
    return NextResponse.json({ error: "Informe o dia da semana." }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data, error } = await db
    .from("business_hours")
    .update({ start_time, end_time, is_closed })
    .eq("weekday", weekday)
    .select()
    .single();

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao atualizar horário" }, { status: 500 });
  }

  return NextResponse.json({ businessHour: data });
}

// Bloqueia uma data específica (folga, feriado, férias).
export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const { date, reason } = body ?? {};

  if (!date) {
    return NextResponse.json({ error: "Informe a data." }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data, error } = await db
    .from("blocked_dates")
    .insert({ date, reason: reason?.trim() || null })
    .select()
    .single();

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao bloquear data (talvez já esteja bloqueada)" }, { status: 500 });
  }

  return NextResponse.json({ blockedDate: data });
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Informe o id." }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { error } = await db.from("blocked_dates").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: "Erro ao desbloquear data" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
