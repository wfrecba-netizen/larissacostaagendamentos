"use client";

import { useEffect, useState } from "react";

type Settings = {
  business_name: string;
  slot_interval_minutes: number;
  deposit_percent: number;
  min_hours_before_booking: number;
  owner_whatsapp_number: string | null;
  address: string | null;
  instagram: string | null;
};

export default function ConfiguracoesPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/admin/configuracoes")
      .then((r) => r.json())
      .then((data) => setSettings(data.settings));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    await fetch("/api/admin/configuracoes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings)
    });
    setSaving(false);
    setSavedAt(Date.now());
  }

  if (!settings) return <p className="text-sm text-gray-500">Carregando...</p>;

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold text-neutral-800">Configurações</h1>
      <form onSubmit={save} className="max-w-md space-y-4 rounded-xl border border-gray-200 bg-white p-4">
        <Field label="Nome do negócio">
          <input
            value={settings.business_name}
            onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </Field>

        <Field label="Intervalo entre horários disponíveis (minutos)">
          <input
            type="number"
            min={5}
            step={5}
            value={settings.slot_interval_minutes}
            onChange={(e) => setSettings({ ...settings, slot_interval_minutes: Number(e.target.value) })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </Field>

        <Field label="Sinal cobrado (% do valor do serviço)">
          <input
            type="number"
            min={0}
            max={100}
            value={settings.deposit_percent}
            onChange={(e) => setSettings({ ...settings, deposit_percent: Number(e.target.value) })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
          <p className="mt-1 text-xs text-gray-500">Coloque 0 se não quiser cobrar sinal.</p>
        </Field>

        <Field label="Antecedência mínima para agendar (horas)">
          <input
            type="number"
            min={0}
            value={settings.min_hours_before_booking}
            onChange={(e) => setSettings({ ...settings, min_hours_before_booking: Number(e.target.value) })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </Field>

        <Field label="Seu WhatsApp (recebe aviso de novo agendamento)">
          <input
            value={settings.owner_whatsapp_number ?? ""}
            onChange={(e) => setSettings({ ...settings, owner_whatsapp_number: e.target.value })}
            placeholder="Ex: 5581999998888"
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </Field>

        <Field label="Endereço (opcional)">
          <input
            value={settings.address ?? ""}
            onChange={(e) => setSettings({ ...settings, address: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </Field>

        <Field label="Instagram (opcional)">
          <input
            value={settings.instagram ?? ""}
            onChange={(e) => setSettings({ ...settings, instagram: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </Field>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-gold-600 py-2 font-medium text-white hover:bg-gold-700 disabled:opacity-60"
        >
          {saving ? "Salvando..." : "Salvar configurações"}
        </button>
        {savedAt && <p className="text-center text-xs text-green-600">Salvo!</p>}
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm text-gray-600">{label}</label>
      {children}
    </div>
  );
}
