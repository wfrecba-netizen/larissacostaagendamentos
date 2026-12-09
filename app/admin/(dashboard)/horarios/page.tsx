"use client";

import { useEffect, useState } from "react";

type BusinessHour = {
  weekday: number;
  start_time: string;
  end_time: string;
  is_closed: boolean;
};

type BlockedDate = {
  id: string;
  date: string;
  reason: string | null;
};

const WEEKDAY_LABELS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export default function HorariosPage() {
  const [hours, setHours] = useState<BusinessHour[]>([]);
  const [blocked, setBlocked] = useState<BlockedDate[]>([]);
  const [loading, setLoading] = useState(true);

  const [newBlockDate, setNewBlockDate] = useState("");
  const [newBlockReason, setNewBlockReason] = useState("");

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/horarios");
    const data = await res.json();
    setHours((data.businessHours ?? []).sort((a: BusinessHour, b: BusinessHour) => a.weekday - b.weekday));
    setBlocked(data.blockedDates ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveHour(hour: BusinessHour) {
    await fetch("/api/admin/horarios", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(hour)
    });
    load();
  }

  function updateLocalHour(weekday: number, patch: Partial<BusinessHour>) {
    setHours((prev) => prev.map((h) => (h.weekday === weekday ? { ...h, ...patch } : h)));
  }

  async function addBlockedDate(e: React.FormEvent) {
    e.preventDefault();
    if (!newBlockDate) return;
    await fetch("/api/admin/horarios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: newBlockDate, reason: newBlockReason })
    });
    setNewBlockDate("");
    setNewBlockReason("");
    load();
  }

  async function removeBlockedDate(id: string) {
    await fetch(`/api/admin/horarios?id=${id}`, { method: "DELETE" });
    load();
  }

  if (loading) return <p className="text-sm text-gray-500">Carregando...</p>;

  return (
    <div className="space-y-8">
      <section>
        <h1 className="mb-3 text-xl font-semibold text-neutral-800">Horário de funcionamento</h1>
        <div className="space-y-2">
          {hours.map((hour) => (
            <div key={hour.weekday} className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
              <span className="w-24 text-sm font-medium text-gray-700">{WEEKDAY_LABELS[hour.weekday]}</span>
              <label className="flex items-center gap-1 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={hour.is_closed}
                  onChange={(e) => updateLocalHour(hour.weekday, { is_closed: e.target.checked })}
                />
                fechado
              </label>
              {!hour.is_closed && (
                <>
                  <input
                    type="time"
                    value={hour.start_time.slice(0, 5)}
                    onChange={(e) => updateLocalHour(hour.weekday, { start_time: e.target.value })}
                    className="rounded-lg border border-gray-300 px-2 py-1 text-sm"
                  />
                  <span className="text-sm text-gray-400">até</span>
                  <input
                    type="time"
                    value={hour.end_time.slice(0, 5)}
                    onChange={(e) => updateLocalHour(hour.weekday, { end_time: e.target.value })}
                    className="rounded-lg border border-gray-300 px-2 py-1 text-sm"
                  />
                </>
              )}
              <button
                onClick={() => saveHour(hour)}
                className="ml-auto rounded-lg bg-gold-600 px-3 py-1.5 text-sm text-white hover:bg-gold-700"
              >
                Salvar
              </button>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium text-neutral-800">Dias bloqueados (folgas, feriados, férias)</h2>
        <div className="space-y-2">
          {blocked.length === 0 && <p className="text-sm text-gray-500">Nenhum dia bloqueado.</p>}
          {blocked.map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-3">
              <span className="text-sm text-gray-700">
                {new Date(`${b.date}T00:00:00`).toLocaleDateString("pt-BR")}
                {b.reason && ` — ${b.reason}`}
              </span>
              <button
                onClick={() => removeBlockedDate(b.id)}
                className="text-sm text-red-600 underline"
              >
                remover
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={addBlockedDate} className="mt-3 flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-sm text-gray-600">Data</label>
            <input
              required
              type="date"
              value={newBlockDate}
              onChange={(e) => setNewBlockDate(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-sm text-gray-600">Motivo (opcional)</label>
            <input
              value={newBlockReason}
              onChange={(e) => setNewBlockReason(e.target.value)}
              placeholder="Ex: viagem"
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <button type="submit" className="rounded-lg bg-gold-600 px-4 py-2 font-medium text-white hover:bg-gold-700">
            Bloquear dia
          </button>
        </form>
      </section>
    </div>
  );
}
