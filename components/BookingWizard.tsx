"use client";

import { useEffect, useMemo, useState } from "react";

type Service = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number;
};

function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function nextDays(count: number) {
  const days: { iso: string; label: string }[] = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
    days.push({ iso, label });
  }
  return days;
}

export default function BookingWizard({ businessName }: { businessName: string }) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const [services, setServices] = useState<Service[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [selectedService, setSelectedService] = useState<Service | null>(null);

  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pix, setPix] = useState<{ qrCode?: string; qrCodeBase64?: string } | null>(null);
  const [depositAmountCents, setDepositAmountCents] = useState(0);

  const days = useMemo(() => nextDays(21), []);

  useEffect(() => {
    fetch("/api/servicos")
      .then((r) => r.json())
      .then((data) => setServices(data.services ?? []))
      .finally(() => setLoadingServices(false));
  }, []);

  useEffect(() => {
    if (!selectedService) return;
    setLoadingSlots(true);
    setSelectedTime(null);
    fetch(`/api/disponibilidade?date=${selectedDate}&duration=${selectedService.duration_minutes}`)
      .then((r) => r.json())
      .then((data) => setSlots(data.slots ?? []))
      .finally(() => setLoadingSlots(false));
  }, [selectedDate, selectedService]);

  function chooseService(service: Service) {
    setSelectedService(service);
    setStep(2);
  }

  function chooseTime(time: string) {
    setSelectedTime(time);
    setStep(3);
  }

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService || !selectedTime) return;

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/agendamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: selectedService.id,
          clientName,
          clientPhone,
          date: selectedDate,
          startTime: selectedTime
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error ?? "Não foi possível agendar. Tente novamente.");
        return;
      }

      setDepositAmountCents(data.appointment.deposit_amount_cents ?? 0);
      setPix(data.pix ?? null);
      setStep(4);
    } catch {
      setErrorMessage("Erro de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="text-2xl font-semibold text-brand-800">{businessName}</h1>
        <p className="mt-1 text-sm text-brand-600">Agende seu horário em poucos passos</p>
      </header>

      <StepIndicator step={step} />

      {step === 1 && (
        <section className="mt-6 space-y-3">
          <h2 className="text-lg font-medium text-brand-800">Escolha o serviço</h2>
          {loadingServices && <p className="text-sm text-gray-500">Carregando serviços...</p>}
          {!loadingServices && services.length === 0 && (
            <p className="text-sm text-gray-500">Nenhum serviço disponível no momento.</p>
          )}
          <div className="space-y-3">
            {services.map((service) => (
              <button
                key={service.id}
                onClick={() => chooseService(service)}
                className="w-full rounded-xl border border-brand-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-400 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-brand-800">{service.name}</span>
                  <span className="font-semibold text-brand-600">{formatBRL(service.price_cents)}</span>
                </div>
                {service.description && (
                  <p className="mt-1 text-sm text-gray-500">{service.description}</p>
                )}
                <p className="mt-1 text-xs text-gray-400">{service.duration_minutes} min</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 2 && selectedService && (
        <section className="mt-6 space-y-4">
          <button onClick={() => setStep(1)} className="text-sm text-brand-600 underline">
            ← trocar serviço
          </button>
          <h2 className="text-lg font-medium text-brand-800">Escolha o dia</h2>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {days.map((day) => (
              <button
                key={day.iso}
                onClick={() => setSelectedDate(day.iso)}
                className={`shrink-0 rounded-lg border px-3 py-2 text-sm capitalize ${
                  selectedDate === day.iso
                    ? "border-brand-500 bg-brand-500 text-white"
                    : "border-brand-200 bg-white text-brand-700"
                }`}
              >
                {day.label}
              </button>
            ))}
          </div>

          <h2 className="text-lg font-medium text-brand-800">Escolha o horário</h2>
          {loadingSlots && <p className="text-sm text-gray-500">Carregando horários...</p>}
          {!loadingSlots && slots.length === 0 && (
            <p className="text-sm text-gray-500">Sem horários livres nesse dia. Escolha outra data.</p>
          )}
          <div className="grid grid-cols-4 gap-2">
            {slots.map((time) => (
              <button
                key={time}
                onClick={() => chooseTime(time)}
                className="rounded-lg border border-brand-200 bg-white py-2 text-sm text-brand-700 hover:border-brand-400"
              >
                {time}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 3 && selectedService && selectedTime && (
        <section className="mt-6 space-y-4">
          <button onClick={() => setStep(2)} className="text-sm text-brand-600 underline">
            ← trocar horário
          </button>
          <h2 className="text-lg font-medium text-brand-800">Seus dados</h2>
          <div className="rounded-lg bg-brand-50 p-3 text-sm text-brand-800">
            {selectedService.name} · {new Date(`${selectedDate}T00:00:00`).toLocaleDateString("pt-BR")} às{" "}
            {selectedTime}
          </div>

          <form onSubmit={submitBooking} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm text-gray-600">Seu nome</label>
              <input
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
                placeholder="Ex: Maria Silva"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-600">Seu WhatsApp (com DDD)</label>
              <input
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
                placeholder="Ex: 81 99999-8888"
              />
            </div>

            {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-brand-600 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? "Agendando..." : "Confirmar agendamento"}
            </button>
          </form>
        </section>
      )}

      {step === 4 && (
        <section className="mt-6 space-y-4 text-center">
          <h2 className="text-lg font-medium text-brand-800">Agendamento recebido! 🎉</h2>
          <p className="text-sm text-gray-600">
            Você vai receber a confirmação pelo WhatsApp no número que informou.
          </p>

          {depositAmountCents > 0 && (
            <div className="rounded-xl border border-brand-200 bg-white p-4">
              <p className="text-sm text-gray-700">
                Para garantir seu horário, é necessário pagar um sinal de{" "}
                <strong>{formatBRL(depositAmountCents)}</strong> via PIX.
              </p>
              {pix?.qrCodeBase64 ? (
                <>
                  <img
                    src={`data:image/png;base64,${pix.qrCodeBase64}`}
                    alt="QR Code do PIX"
                    className="mx-auto mt-3 h-48 w-48"
                  />
                  {pix.qrCode && (
                    <button
                      onClick={() => navigator.clipboard.writeText(pix.qrCode!)}
                      className="mt-2 text-sm text-brand-600 underline"
                    >
                      copiar código PIX
                    </button>
                  )}
                </>
              ) : (
                <p className="mt-2 text-sm text-gray-500">
                  A profissional vai te enviar a chave PIX pelo WhatsApp para o pagamento do sinal.
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function StepIndicator({ step }: { step: number }) {
  const labels = ["Serviço", "Data e hora", "Seus dados", "Confirmado"];
  return (
    <div className="flex items-center justify-center gap-2 text-xs text-gray-400">
      {labels.map((label, i) => (
        <span key={label} className={i + 1 <= step ? "font-semibold text-brand-600" : ""}>
          {label}
          {i < labels.length - 1 && <span className="mx-1">›</span>}
        </span>
      ))}
    </div>
  );
}
