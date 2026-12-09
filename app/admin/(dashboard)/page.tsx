"use client";

import { useEffect, useState } from "react";

type Appointment = {
  id: string;
  service_name_snapshot: string;
  service_price_cents_snapshot: number;
  addon_name_snapshot: string | null;
  addon_price_cents: number;
  client_name: string;
  client_phone: string;
  date: string;
  start_time: string;
  end_time: string;
  status: string;
  deposit_amount_cents: number;
  deposit_status: string;
  notes: string | null;
};

const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Aguardando confirmação",
  confirmed: "Confirmado",
  cancelled: "Cancelado",
  completed: "Atendido",
  no_show: "Não compareceu"
};

const STATUS_COLORS: Record<string, string> = {
  pending_payment: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
  completed: "bg-gray-100 text-gray-700",
  no_show: "bg-gray-200 text-gray-700"
};

function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function AdminDashboardPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPast, setShowPast] = useState(false);

  async function load() {
    setLoading(true);
    const from = showPast ? undefined : new Date().toISOString().slice(0, 10);
    const url = from ? `/api/agendamentos?from=${from}` : "/api/agendamentos";
    const res = await fetch(url);
    const data = await res.json();
    setAppointments(data.appointments ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPast]);

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/agendamentos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    load();
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-800">Agendamentos</h1>
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
          incluir datas passadas
        </label>
      </div>

      {loading && <p className="text-sm text-neutral-500">Carregando...</p>}
      {!loading && appointments.length === 0 && (
        <p className="text-sm text-neutral-500">Nenhum agendamento encontrado.</p>
      )}

      <div className="space-y-3">
        {appointments.map((a) => (
          <div key={a.id} className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium text-neutral-900">
                  {new Date(`${a.date}T00:00:00`).toLocaleDateString("pt-BR")} às {a.start_time.slice(0, 5)}
                </p>
                <p className="text-sm text-neutral-600">
                  {a.service_name_snapshot}
                  {a.addon_name_snapshot && ` + ${a.addon_name_snapshot}`} ·{" "}
                  {formatBRL(a.service_price_cents_snapshot + a.addon_price_cents)}
                </p>
                <p className="mt-1 text-sm text-neutral-800">
                  {a.client_name} ·{" "}
                  <a
                    href={`https://wa.me/${a.client_phone}`}
                    target="_blank"
                    className="text-gold-600 underline"
                  >
                    {a.client_phone}
                  </a>
                </p>
                {a.deposit_amount_cents > 0 && (
                  <p className="mt-1 text-xs text-neutral-500">
                    Sinal: {formatBRL(a.deposit_amount_cents)} ({a.deposit_status})
                  </p>
                )}
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_COLORS[a.status]}`}>
                {STATUS_LABELS[a.status]}
              </span>
            </div>

            {(a.status === "pending_payment" || a.status === "confirmed") && (
              <div className="mt-3 flex gap-2">
                {a.status === "pending_payment" && (
                  <button
                    onClick={() => updateStatus(a.id, "confirmed")}
                    className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700"
                  >
                    Confirmar
                  </button>
                )}
                <button
                  onClick={() => updateStatus(a.id, "cancelled")}
                  className="rounded-lg bg-red-100 px-3 py-1.5 text-sm text-red-700 hover:bg-red-200"
                >
                  Cancelar
                </button>
                {a.status === "confirmed" && (
                  <button
                    onClick={() => updateStatus(a.id, "completed")}
                    className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200"
                  >
                    Marcar como atendido
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
