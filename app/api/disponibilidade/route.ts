export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { checkDesiredTimeOrSuggest } from "@/lib/availability";

// A cliente informa o horário que quer; o site só diz se deu certo ou
// sugere os horários livres mais próximos — nunca expõe a agenda do
// dia inteira.
export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date");
  const duration = Number(request.nextUrl.searchParams.get("duration") ?? 30);
  const desired = request.nextUrl.searchParams.get("desired");

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Parâmetro 'date' inválido (use YYYY-MM-DD)" }, { status: 400 });
  }

  if (!desired || !/^\d{2}:\d{2}$/.test(desired)) {
    return NextResponse.json({ error: "Parâmetro 'desired' inválido (use HH:MM)" }, { status: 400 });
  }

  if (!Number.isFinite(duration) || duration <= 0) {
    return NextResponse.json({ error: "Parâmetro 'duration' inválido" }, { status: 400 });
  }

  try {
    const result = await checkDesiredTimeOrSuggest(date, duration, desired);
    if (request.nextUrl.searchParams.get("debug") === "1") {
      const { debugInfo } = await import("@/lib/availability");
      return NextResponse.json({ ...result, debug: await debugInfo(date) });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Erro ao verificar disponibilidade", detail: String(err) }, { status: 500 });
  }
}
