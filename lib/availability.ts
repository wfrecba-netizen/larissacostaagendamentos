import { supabaseAdmin } from "@/lib/supabase/server";

type TimeRange = { start: string; end: string };

/** Soma minutos a um horário "HH:MM", devolvendo "HH:MM". */
function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  const hh = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const mm = (total % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function overlaps(a: TimeRange, b: TimeRange) {
  return toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end);
}

/**
 * Data e hora atuais no fuso do negócio (ex: America/Sao_Paulo), não no
 * fuso do servidor (que na Vercel é UTC). Sem isso, a checagem de
 * "antecedência mínima" ficaria algumas horas erradas.
 */
function nowInTimezone(timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(new Date());

  const map: Record<string, string> = {};
  for (const part of parts) map[part.type] = part.value;

  return {
    date: `${map.year}-${map.month}-${map.day}`,
    minutesSinceMidnight: Number(map.hour) * 60 + Number(map.minute)
  };
}

/**
 * Calcula os horários livres em uma data, para um serviço com a
 * duração "durationMinutes", considerando o expediente semanal, dias
 * bloqueados e os agendamentos já existentes naquele dia.
 */
export async function getAvailableSlots(date: string, durationMinutes: number) {
  const db = supabaseAdmin();

  const [{ data: settings }, { data: blocked }] = await Promise.all([
    db.from("settings").select("*").eq("id", 1).single(),
    db.from("blocked_dates").select("date").eq("date", date).maybeSingle()
  ]);

  if (blocked) {
    return [];
  }

  const weekday = new Date(`${date}T00:00:00`).getDay();
  const { data: hours } = await db
    .from("business_hours")
    .select("*")
    .eq("weekday", weekday)
    .single();

  if (!hours || hours.is_closed) {
    return [];
  }

  const { data: existingAppointments } = await db
    .from("appointments")
    .select("start_time, end_time")
    .eq("date", date)
    .neq("status", "cancelled");

  const busy: TimeRange[] = (existingAppointments ?? []).map((a) => ({
    start: a.start_time.slice(0, 5),
    end: a.end_time.slice(0, 5)
  }));

  const slotInterval = settings?.slot_interval_minutes ?? 30;
  const minHoursBefore = settings?.min_hours_before_booking ?? 2;

  const slots: string[] = [];
  let cursor = hours.start_time.slice(0, 5);
  const closeTime = hours.end_time.slice(0, 5);

  const now = nowInTimezone(settings?.timezone ?? "America/Sao_Paulo");
  const isToday = date === now.date;
  const earliestAllowedMinutes = isToday
    ? now.minutesSinceMidnight + minHoursBefore * 60
    : -Infinity;

  while (toMinutes(cursor) + durationMinutes <= toMinutes(closeTime)) {
    const candidate: TimeRange = { start: cursor, end: addMinutes(cursor, durationMinutes) };
    const isBusy = busy.some((b) => overlaps(candidate, b));
    const isTooSoon = toMinutes(cursor) < earliestAllowedMinutes;

    if (!isBusy && !isTooSoon) {
      slots.push(cursor);
    }

    cursor = addMinutes(cursor, slotInterval);
  }

  return slots;
}

/**
 * Verifica se o horário exato que a cliente pediu está livre. Se não
 * estiver, devolve os horários livres mais próximos daquele pedido
 * (em vez de expor a agenda inteira do dia).
 */
export async function checkDesiredTimeOrSuggest(
  date: string,
  durationMinutes: number,
  desiredTime: string,
  suggestionCount = 3
) {
  const db = supabaseAdmin();

  const [{ data: settings }, { data: blocked }] = await Promise.all([
    db.from("settings").select("*").eq("id", 1).single(),
    db.from("blocked_dates").select("date").eq("date", date).maybeSingle()
  ]);

  if (blocked) {
    return { available: false as const, suggestions: [] as string[] };
  }

  const weekday = new Date(`${date}T00:00:00`).getDay();
  const { data: hours } = await db.from("business_hours").select("*").eq("weekday", weekday).single();

  if (!hours || hours.is_closed) {
    return { available: false as const, suggestions: [] as string[] };
  }

  const openTime = hours.start_time.slice(0, 5);
  const closeTime = hours.end_time.slice(0, 5);

  const { data: existingAppointments } = await db
    .from("appointments")
    .select("start_time, end_time")
    .eq("date", date)
    .neq("status", "cancelled");

  const busy: TimeRange[] = (existingAppointments ?? []).map((a) => ({
    start: a.start_time.slice(0, 5),
    end: a.end_time.slice(0, 5)
  }));

  const minHoursBefore = settings?.min_hours_before_booking ?? 2;
  const now = nowInTimezone(settings?.timezone ?? "America/Sao_Paulo");
  const isToday = date === now.date;
  const earliestAllowedMinutes = isToday ? now.minutesSinceMidnight + minHoursBefore * 60 : -Infinity;

  const desiredRange: TimeRange = { start: desiredTime, end: addMinutes(desiredTime, durationMinutes) };
  const fitsBusinessHours =
    toMinutes(desiredTime) >= toMinutes(openTime) && toMinutes(desiredRange.end) <= toMinutes(closeTime);
  const isTooSoon = toMinutes(desiredTime) < earliestAllowedMinutes;
  const isBusy = busy.some((b) => overlaps(desiredRange, b));

  const debug = {
    date,
    desiredTime,
    desiredRange,
    busy,
    fitsBusinessHours,
    isTooSoon,
    isBusy,
    earliestAllowedMinutes,
    nowDate: now.date
  };

  if (fitsBusinessHours && !isTooSoon && !isBusy) {
    return { available: true as const, slot: desiredTime, debug };
  }

  const allSlots = await getAvailableSlots(date, durationMinutes);
  const desiredMinutes = toMinutes(desiredTime);
  const suggestions = [...allSlots]
    .sort((a, b) => Math.abs(toMinutes(a) - desiredMinutes) - Math.abs(toMinutes(b) - desiredMinutes))
    .slice(0, suggestionCount)
    .sort((a, b) => toMinutes(a) - toMinutes(b));

  return { available: false as const, suggestions, debug };
}

// TEMPORÁRIO: só para depurar o bug de disponibilidade em produção.
// Remover depois.
export async function debugInfo(date: string) {
  const db = supabaseAdmin();
  const { data: existingAppointments, error } = await db
    .from("appointments")
    .select("start_time, end_time, status")
    .eq("date", date)
    .neq("status", "cancelled");
  return { date, existingAppointments, error };
}
