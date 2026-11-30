export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/requireAdmin";

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const db = supabaseAdmin();
  const { data, error } = await db.from("settings").select("*").eq("id", 1).single();

  if (error) {
    return NextResponse.json({ error: "Erro ao buscar configurações" }, { status: 500 });
  }

  return NextResponse.json({ settings: data });
}

const ALLOWED_FIELDS = [
  "business_name",
  "slot_interval_minutes",
  "deposit_percent",
  "min_hours_before_booking",
  "owner_whatsapp_number",
  "address",
  "instagram"
];

export async function PATCH(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Corpo inválido" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  for (const field of ALLOWED_FIELDS) {
    if (field in body) updates[field] = body[field];
  }

  const db = supabaseAdmin();
  const { data, error } = await db.from("settings").update(updates).eq("id", 1).select().single();

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao salvar configurações" }, { status: 500 });
  }

  return NextResponse.json({ settings: data });
}
