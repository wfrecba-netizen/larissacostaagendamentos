export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getAvailableSlots } from "@/lib/availability";

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date");
  const duration = Number(request.nextUrl.searchParams.get("duration") ?? 30);

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Parâmetro 'date' inválido (use YYYY-MM-DD)" }, { status: 400 });
  }

  if (!Number.isFinite(duration) || duration <= 0) {
    return NextResponse.json({ error: "Parâmetro 'duration' inválido" }, { status: 400 });
  }

  try {
    const slots = await getAvailableSlots(date, duration);
    return NextResponse.json({ slots });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Erro ao calcular horários disponíveis" }, { status: 500 });
  }
}
