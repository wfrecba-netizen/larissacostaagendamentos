"use client";

import { useEffect, useState } from "react";

type Addon = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number;
  active: boolean;
};

function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function AdicionaisPage() {
  const [addons, setAddons] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState(10);
  const [priceReais, setPriceReais] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/adicionais");
    const data = await res.json();
    setAddons(data.addons ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function createAddon(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const priceCents = Math.round(Number(priceReais.replace(",", ".")) * 100);
    await fetch("/api/admin/adicionais", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        duration_minutes: duration,
        price_cents: priceCents,
        position: addons.length
      })
    });
    setName("");
    setDescription("");
    setDuration(10);
    setPriceReais("");
    setSaving(false);
    load();
  }

  async function toggleActive(addon: Addon) {
    await fetch(`/api/admin/adicionais/${addon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !addon.active })
    });
    load();
  }

  async function deleteAddon(id: string) {
    if (!confirm("Excluir este adicional? Essa ação não pode ser desfeita.")) return;
    await fetch(`/api/admin/adicionais/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold text-neutral-800">Adicionais</h1>
      <p className="mb-4 text-sm text-neutral-500">
        Itens extras que a cliente pode incluir no agendamento (ex: epilação de buço).
      </p>

      {loading && <p className="text-sm text-neutral-500">Carregando...</p>}

      <div className="space-y-2">
        {addons.map((addon) => (
          <div
            key={addon.id}
            className="flex items-center justify-between rounded-lg border border-neutral-200 bg-white p-3"
          >
            <div>
              <p className={`font-medium ${addon.active ? "text-neutral-900" : "text-neutral-400 line-through"}`}>
                {addon.name}
              </p>
              <p className="text-sm text-neutral-500">
                {addon.duration_minutes} min · + {formatBRL(addon.price_cents)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => toggleActive(addon)}
                className="rounded-lg bg-neutral-100 px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-200"
              >
                {addon.active ? "Desativar" : "Ativar"}
              </button>
              <button
                onClick={() => deleteAddon(addon.id)}
                className="rounded-lg bg-red-100 px-3 py-1.5 text-sm text-red-700 hover:bg-red-200"
              >
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>

      <h2 className="mb-2 mt-8 text-lg font-medium text-neutral-800">Novo adicional</h2>
      <form onSubmit={createAddon} className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-sm text-neutral-600">Nome</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Epilação de buço"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-neutral-600">Descrição (opcional)</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2"
          />
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-sm text-neutral-600">Tempo extra (minutos)</label>
            <input
              required
              type="number"
              min={0}
              step={5}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-sm text-neutral-600">Preço (R$)</label>
            <input
              required
              value={priceReais}
              onChange={(e) => setPriceReais(e.target.value)}
              placeholder="Ex: 10,00"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-gold-600 px-4 py-2 font-medium text-white hover:bg-gold-700 disabled:opacity-60"
        >
          {saving ? "Salvando..." : "Adicionar"}
        </button>
      </form>
    </div>
  );
}
