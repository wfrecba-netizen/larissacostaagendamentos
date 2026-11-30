export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/requireAdmin";

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Corpo inválido" }, { status: 400 });
  }

  const allowedFields = ["name", "description", "duration_minutes", "price_cents", "active", "position"];
  const updates: Record<string, unknown> = {};
  for (const field of allowedFields) {
    if (field in body) updates[field] = body[field];
  }

  const db = supabaseAdmin();
  const { data, error } = await db
    .from("services")
    .update(updates)
    .eq("id", params.id)
    .select()
    .single();

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao atualizar serviço" }, { status: 500 });
  }

  return NextResponse.json({ service: data });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const db = supabaseAdmin();
  const { error } = await db.from("services").delete().eq("id", params.id);

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao excluir serviço" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
