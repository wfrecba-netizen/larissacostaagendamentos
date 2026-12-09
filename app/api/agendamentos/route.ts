export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { checkDesiredTimeOrSuggest } from "@/lib/availability";
import { sendWhatsAppTemplate, formatBRL, formatDateBR } from "@/lib/whatsapp";
import { createPixPayment } from "@/lib/mercadopago";
import { ADMIN_COOKIE_NAME, isValidAdminToken } from "@/lib/auth";

function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  const hh = Math.floor(total / 60).toString().padStart(2, "0");
  const mm = (total % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);

  if (!body) {
    return NextResponse.json({ error: "Corpo da requisição inválido" }, { status: 400 });
  }

  const { serviceId, addonId, clientName, clientPhone, date, startTime } = body as Record<string, string>;

  if (!serviceId || !clientName?.trim() || !clientPhone?.trim() || !date || !startTime) {
    return NextResponse.json({ error: "Preencha todos os campos." }, { status: 400 });
  }

  const digitsPhone = onlyDigits(clientPhone);
  if (digitsPhone.length < 10) {
    return NextResponse.json({ error: "Telefone inválido." }, { status: 400 });
  }
  // Garante formato internacional com DDI do Brasil (55) se o cliente
  // digitou só DDD + número.
  const normalizedPhone = digitsPhone.startsWith("55") ? digitsPhone : `55${digitsPhone}`;

  const db = supabaseAdmin();

  const { data: service, error: serviceError } = await db
    .from("services")
    .select("*")
    .eq("id", serviceId)
    .eq("active", true)
    .single();

  if (serviceError || !service) {
    return NextResponse.json({ error: "Serviço não encontrado." }, { status: 404 });
  }

  let addon: { id: string; name: string; duration_minutes: number; price_cents: number } | null = null;
  if (addonId) {
    const { data: addonRow, error: addonError } = await db
      .from("addons")
      .select("*")
      .eq("id", addonId)
      .eq("active", true)
      .single();

    if (addonError || !addonRow) {
      return NextResponse.json({ error: "Adicional não encontrado." }, { status: 404 });
    }
    addon = addonRow;
  }

  const totalDuration = service.duration_minutes + (addon?.duration_minutes ?? 0);

  // Revalida que o horário ainda está livre (evita condição de corrida
  // entre duas pessoas agendando ao mesmo tempo).
  const availability = await checkDesiredTimeOrSuggest(date, totalDuration, startTime);
  if (!availability.available) {
    return NextResponse.json(
      {
        error: "Esse horário não está mais disponível. Escolha outro.",
        suggestions: availability.suggestions
      },
      { status: 409 }
    );
  }

  const { data: settings } = await db.from("settings").select("*").eq("id", 1).single();
  const depositPercent = settings?.deposit_percent ?? 50;
  const totalPriceCents = service.price_cents + (addon?.price_cents ?? 0);
  const depositAmountCents = Math.round((totalPriceCents * depositPercent) / 100);
  const endTime = addMinutes(startTime, totalDuration);

  const { data: appointment, error: insertError } = await db
    .from("appointments")
    .insert({
      service_id: service.id,
      service_name_snapshot: service.name,
      service_price_cents_snapshot: service.price_cents,
      addon_id: addon?.id ?? null,
      addon_name_snapshot: addon?.name ?? null,
      addon_price_cents: addon?.price_cents ?? 0,
      client_name: clientName.trim(),
      client_phone: normalizedPhone,
      date,
      start_time: startTime,
      end_time: endTime,
      deposit_amount_cents: depositAmountCents,
      deposit_status: depositAmountCents > 0 ? "pending" : "not_required"
    })
    .select()
    .single();

  if (insertError || !appointment) {
    console.error(insertError);
    const message = insertError?.message?.includes("ocupado")
      ? "Esse horário acabou de ser preenchido por outra pessoa. Escolha outro."
      : "Não foi possível criar o agendamento.";
    return NextResponse.json({ error: message }, { status: 409 });
  }

  let pix: { qrCode?: string; qrCodeBase64?: string } = {};

  const serviceLabel = addon ? `${service.name} + ${addon.name}` : service.name;

  if (depositAmountCents > 0) {
    const pixResult = await createPixPayment({
      amountCents: depositAmountCents,
      description: `Sinal - ${serviceLabel}`,
      appointmentId: appointment.id,
      payerName: clientName.trim()
    });

    if (pixResult.ok) {
      pix = { qrCode: pixResult.qrCode, qrCodeBase64: pixResult.qrCodeBase64 };
      await db
        .from("appointments")
        .update({ payment_provider_id: pixResult.paymentId })
        .eq("id", appointment.id);
    }
  }

  const dateBR = formatDateBR(date);
  const depositText =
    depositAmountCents > 0 ? formatBRL(depositAmountCents) : "sem sinal";

  // Notifica a cliente (template precisa existir e estar aprovado no
  // Meta Business Manager — ver README.md).
  await sendWhatsAppTemplate(normalizedPhone, "whatsapp_confirmacao_cliente", [
    clientName.trim(),
    serviceLabel,
    dateBR,
    startTime,
    depositText
  ]).catch(() => null);

  // Notifica a profissional sobre o novo agendamento.
  if (settings?.owner_whatsapp_number) {
    await sendWhatsAppTemplate(settings.owner_whatsapp_number, "whatsapp_novo_agendamento_dona", [
      clientName.trim(),
      serviceLabel,
      dateBR,
      startTime
    ]).catch(() => null);
  }

  return NextResponse.json({ appointment, pix });
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!(await isValidAdminToken(token))) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");

  const db = supabaseAdmin();
  let query = db.from("appointments").select("*").order("date").order("start_time");

  if (from) query = query.gte("date", from);
  if (to) query = query.lte("date", to);

  const { data, error } = await query;

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao buscar agendamentos" }, { status: 500 });
  }

  return NextResponse.json({ appointments: data });
}
