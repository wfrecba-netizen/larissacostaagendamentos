export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendWhatsAppText } from "@/lib/whatsapp";

/**
 * Verificação do webhook (passo obrigatório do Meta ao cadastrar a URL
 * em Configurações do app > WhatsApp > Configuração > Webhooks).
 */
export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }

  return new NextResponse("Token de verificação inválido", { status: 403 });
}

/**
 * Recebe mensagens que os clientes mandam para o número do WhatsApp.
 * Se a pessoa responder "CONFIRMAR" ou "CANCELAR" dentro das 24h após
 * receber a mensagem de agendamento, atualizamos o status automaticamente.
 * Qualquer outra mensagem é ignorada (não há um chatbot completo aqui —
 * ver README.md para evoluir para agendamento 100% pelo WhatsApp).
 */
export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => null);
  if (!payload) {
    return NextResponse.json({ ok: true });
  }

  try {
    const entry = payload.entry?.[0];
    const change = entry?.changes?.[0];
    const message = change?.value?.messages?.[0];

    if (!message || message.type !== "text") {
      return NextResponse.json({ ok: true });
    }

    const from = message.from as string;
    const text = (message.text?.body ?? "").trim().toLowerCase();

    const db = supabaseAdmin();

    const { data: appointment } = await db
      .from("appointments")
      .select("*")
      .eq("client_phone", from)
      .eq("status", "pending_payment")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!appointment) {
      return NextResponse.json({ ok: true });
    }

    if (text.includes("confirmar")) {
      await db.from("appointments").update({ status: "confirmed" }).eq("id", appointment.id);
      await sendWhatsAppText(
        from,
        `Prontinho, ${appointment.client_name}! Seu agendamento de ${appointment.service_name_snapshot} está confirmado. Até breve! 💛`
      );
    } else if (text.includes("cancelar")) {
      await db.from("appointments").update({ status: "cancelled" }).eq("id", appointment.id);
      await sendWhatsAppText(
        from,
        `Agendamento cancelado, ${appointment.client_name}. Quando quiser reagendar, é só acessar o link de agendamento novamente. 💛`
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Erro ao processar webhook do WhatsApp:", err);
    // Sempre responde 200 para a Meta não ficar reenviando o mesmo evento.
    return NextResponse.json({ ok: true });
  }
}
