export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { ADMIN_COOKIE_NAME, isValidAdminToken } from "@/lib/auth";
import { sendWhatsAppTemplate, formatDateBR } from "@/lib/whatsapp";

const ALLOWED_STATUSES = ["confirmed", "cancelled", "completed", "no_show"];

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!(await isValidAdminToken(token))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const status = body?.status as string | undefined;

  if (!status || !ALLOWED_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Status inválido." }, { status: 400 });
  }

  const db = supabaseAdmin();

  const { data: appointment, error } = await db
    .from("appointments")
    .update({ status })
    .eq("id", params.id)
    .select()
    .single();

  if (error || !appointment) {
    console.error(error);
    return NextResponse.json({ error: "Não foi possível atualizar o agendamento." }, { status: 500 });
  }

  if (status === "confirmed") {
    await sendWhatsAppTemplate(appointment.client_phone, "whatsapp_agendamento_confirmado", [
      appointment.client_name,
      appointment.service_name_snapshot,
      formatDateBR(appointment.date),
      appointment.start_time.slice(0, 5)
    ]).catch(() => null);
  }

  if (status === "cancelled") {
    await sendWhatsAppTemplate(appointment.client_phone, "whatsapp_agendamento_cancelado", [
      appointment.client_name,
      appointment.service_name_snapshot,
      formatDateBR(appointment.date),
      appointment.start_time.slice(0, 5)
    ]).catch(() => null);
  }

  return NextResponse.json({ appointment });
}
