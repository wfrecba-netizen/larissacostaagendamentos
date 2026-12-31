"use client";

import { useEffect, useMemo, useState } from "react";
import Logo from "@/components/Logo";

type Service = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number;
};

type Addon = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number;
};

function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Usa os componentes de data locais do navegador (ano/mês/dia), nunca
// toISOString() — que converte para UTC e pode "pular" para o dia
// seguinte dependendo da hora, desalinhando com o rótulo exibido.
function toLocalISODate(d: Date) {
  const year = d.getFullYear();
  const month = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayISO() {
  return toLocalISODate(new Date());
}

function nextDays(count: number) {
  const days: { iso: string; label: string }[] = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = toLocalISODate(d);
    const label = d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
    days.push({ iso, label });
  }
  return days;
}

type Step = "servico" | "adicional" | "horario" | "dados" | "confirmado";

export default function BookingWizard() {
  const [step, setStep] = useState<Step>("servico");

  const [services, setServices] = useState<Service[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [selectedService, setSelectedService] = useState<Service | null>(null);

  const [addons, setAddons] = useState<Addon[]>([]);
  const [loadingAddons, setLoadingAddons] = useState(true);
  const [selectedAddon, setSelectedAddon] = useState<Addon | null>(null);

  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [desiredTime, setDesiredTime] = useState("");
  const [confirmedTime, setConfirmedTime] = useState<string | null>(null);
  const [checkingTime, setCheckingTime] = useState(false);
  const [suggestions, setSuggestions] = useState<string[] | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pix, setPix] = useState<{ qrCode?: string; qrCodeBase64?: string } | null>(null);
  const [depositAmountCents, setDepositAmountCents] = useState(0);

  const days = useMemo(() => nextDays(21), []);

  const totalDuration = (selectedService?.duration_minutes ?? 0) + (selectedAddon?.duration_minutes ?? 0);

  useEffect(() => {
    fetch("/api/servicos")
      .then((r) => r.json())
      .then((data) => setServices(data.services ?? []))
      .finally(() => setLoadingServices(false));

    fetch("/api/adicionais")
      .then((r) => r.json())
      .then((data) => setAddons(data.addons ?? []))
      .finally(() => setLoadingAddons(false));
  }, []);

  function chooseService(service: Service) {
    setSelectedService(service);
    setStep(addons.length > 0 ? "adicional" : "horario");
  }

  function chooseAddon(addon: Addon | null) {
    setSelectedAddon(addon);
    setStep("horario");
  }

  async function verifyTime(time: string) {
    if (!selectedService || !time) return;

    setCheckingTime(true);
    setTimeError(null);
    setSuggestions(null);

    try {
      const res = await fetch(
        `/api/disponibilidade?date=${selectedDate}&duration=${totalDuration}&desired=${time}`
      );
      const data = await res.json();

      if (data.available) {
        setConfirmedTime(data.slot);
        setStep("dados");
      } else {
        setSuggestions(data.suggestions ?? []);
        if (!data.suggestions || data.suggestions.length === 0) {
          setTimeError("Sem horários livres nesse dia. Escolha outra data.");
        }
      }
    } catch {
      setTimeError("Erro ao verificar o horário. Tente novamente.");
    } finally {
      setCheckingTime(false);
    }
  }

  function pickSuggestion(time: string) {
    setConfirmedTime(time);
    setSuggestions(null);
    setStep("dados");
  }

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService || !confirmedTime) return;

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/agendamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: selectedService.id,
          addonId: selectedAddon?.id,
          clientName,
          clientPhone,
          date: selectedDate,
          startTime: confirmedTime
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error ?? "Não foi possível agendar. Tente novamente.");
        if (data.suggestions) {
          setSuggestions(data.suggestions);
          setConfirmedTime(null);
          setStep("horario");
        }
        return;
      }

      setDepositAmountCents(data.appointment.deposit_amount_cents ?? 0);
      setPix(data.pix ?? null);
      setStep("confirmado");
    } catch {
      setErrorMessage("Erro de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <header className="mb-8 flex flex-col items-center text-center">
        {step === "servico" ? (
          <Logo variant="completa" className="h-auto w-72 sm:w-80" />
        ) : (
          <Logo variant="nome" className="h-auto w-40" />
        )}
      </header>

      <StepIndicator step={step} hasAddonStep={addons.length > 0} />

      {step === "servico" && (
        <section className="mt-6 space-y-3">
          <h2 className="text-lg font-medium text-neutral-800">Escolha o serviço</h2>
          {(loadingServices || loadingAddons) && (
            <p className="text-sm text-neutral-400">Carregando serviços...</p>
          )}
          {!loadingServices && !loadingAddons && services.length === 0 && (
            <p className="text-sm text-neutral-400">Nenhum serviço disponível no momento.</p>
          )}
          <div className="space-y-3">
            {!loadingAddons && services.map((service) => (
              <button
                key={service.id}
                onClick={() => chooseService(service)}
                className="w-full rounded-xl border border-neutral-200 bg-white p-4 text-left shadow-sm transition hover:border-gold-400 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-neutral-800">{service.name}</span>
                  <span className="font-semibold text-gold-600">{formatBRL(service.price_cents)}</span>
                </div>
                {service.description && (
                  <p className="mt-1 text-sm text-neutral-500">{service.description}</p>
                )}
                <p className="mt-1 text-xs text-neutral-400">{service.duration_minutes} min</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === "adicional" && selectedService && (
        <section className="mt-6 space-y-3">
          <button onClick={() => setStep("servico")} className="text-sm text-gold-600 underline">
            ← trocar serviço
          </button>
          <h2 className="text-lg font-medium text-neutral-800">Quer incluir um adicional?</h2>
          <div className="space-y-3">
            {addons.map((addon) => (
              <button
                key={addon.id}
                onClick={() => chooseAddon(addon)}
                className="w-full rounded-xl border border-neutral-200 bg-white p-4 text-left shadow-sm transition hover:border-gold-400 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-neutral-800">{addon.name}</span>
                  <span className="font-semibold text-gold-600">+ {formatBRL(addon.price_cents)}</span>
                </div>
                {addon.description && <p className="mt-1 text-sm text-neutral-500">{addon.description}</p>}
              </button>
            ))}
            <button
              onClick={() => chooseAddon(null)}
              className="w-full rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-4 text-center text-sm text-neutral-500 hover:border-neutral-400"
            >
              Não, obrigada
            </button>
          </div>
        </section>
      )}

      {step === "horario" && selectedService && (
        <section className="mt-6 space-y-4">
          <button
            onClick={() => setStep(addons.length > 0 ? "adicional" : "servico")}
            className="text-sm text-gold-600 underline"
          >
            ← voltar
          </button>
          <h2 className="text-lg font-medium text-neutral-800">Escolha o dia</h2>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {days.map((day) => (
              <button
                key={day.iso}
                onClick={() => {
                  setSelectedDate(day.iso);
                  setSuggestions(null);
                  setTimeError(null);
                }}
                className={`shrink-0 rounded-lg border px-3 py-2 text-sm capitalize ${
                  selectedDate === day.iso
                    ? "border-gold-500 bg-gold-500 text-white"
                    : "border-neutral-200 bg-white text-neutral-700"
                }`}
              >
                {day.label}
              </button>
            ))}
          </div>

          <h2 className="text-lg font-medium text-neutral-800">Que horário você prefere?</h2>
          <div className="flex gap-2">
            <input
              type="time"
              value={desiredTime}
              onChange={(e) => {
                setDesiredTime(e.target.value);
                setSuggestions(null);
                setTimeError(null);
              }}
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2"
            />
            <button
              onClick={() => verifyTime(desiredTime)}
              disabled={!desiredTime || checkingTime}
              className="rounded-lg bg-gold-600 px-4 py-2 font-medium text-white hover:bg-gold-700 disabled:opacity-60"
            >
              {checkingTime ? "Verificando..." : "Verificar"}
            </button>
          </div>

          {timeError && <p className="text-sm text-red-600">{timeError}</p>}

          {suggestions && suggestions.length > 0 && (
            <div className="rounded-lg bg-neutral-100 p-3">
              <p className="mb-2 text-sm text-neutral-600">
                Esse horário não está livre. Mais próximos disponíveis:
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((time) => (
                  <button
                    key={time}
                    onClick={() => pickSuggestion(time)}
                    className="rounded-lg border border-gold-400 bg-white px-3 py-2 text-sm text-gold-700 hover:bg-gold-50"
                  >
                    {time}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {step === "dados" && selectedService && confirmedTime && (
        <section className="mt-6 space-y-4">
          <button onClick={() => setStep("horario")} className="text-sm text-gold-600 underline">
            ← trocar horário
          </button>
          <h2 className="text-lg font-medium text-neutral-800">Seus dados</h2>
          <div className="rounded-lg bg-neutral-100 p-3 text-sm text-neutral-700">
            {selectedService.name}
            {selectedAddon ? ` + ${selectedAddon.name}` : ""} ·{" "}
            {new Date(`${selectedDate}T00:00:00`).toLocaleDateString("pt-BR")} às {confirmedTime}
          </div>

          <form onSubmit={submitBooking} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm text-neutral-600">Seu nome</label>
              <input
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2"
                placeholder="Ex: Maria Silva"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-neutral-600">Seu WhatsApp (com DDD)</label>
              <input
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2"
                placeholder="Ex: 81 99999-8888"
              />
            </div>

            {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-gold-600 py-3 font-medium text-white hover:bg-gold-700 disabled:opacity-60"
            >
              {submitting ? "Agendando..." : "Confirmar agendamento"}
            </button>
          </form>
        </section>
      )}

      {step === "confirmado" && (
        <section className="mt-6 space-y-4 text-center">
          <h2 className="text-lg font-medium text-neutral-800">Agendamento recebido! 🎉</h2>
          <p className="text-sm text-neutral-600">
            Você vai receber a confirmação pelo WhatsApp no número que informou.
          </p>

          {depositAmountCents > 0 && (
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-sm text-neutral-700">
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
                      className="mt-2 text-sm text-gold-600 underline"
                    >
                      copiar código PIX
                    </button>
                  )}
                </>
              ) : (
                <p className="mt-2 text-sm text-neutral-500">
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

function StepIndicator({ step, hasAddonStep }: { step: Step; hasAddonStep: boolean }) {
  const allSteps: { key: Step; label: string }[] = [
    { key: "servico", label: "Serviço" },
    ...(hasAddonStep ? [{ key: "adicional" as Step, label: "Adicional" }] : []),
    { key: "horario", label: "Data e hora" },
    { key: "dados", label: "Seus dados" },
    { key: "confirmado", label: "Confirmado" }
  ];

  const currentIndex = allSteps.findIndex((s) => s.key === step);

  return (
    <div className="flex items-center justify-center gap-1 text-xs text-neutral-400">
      {allSteps.map((s, i) => (
        <span key={s.key} className={i <= currentIndex ? "font-semibold text-gold-600" : ""}>
          {s.label}
          {i < allSteps.length - 1 && <span className="mx-1">›</span>}
        </span>
      ))}
    </div>
  );
}
