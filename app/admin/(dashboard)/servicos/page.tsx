"use client";

import { useEffect, useState } from "react";

type Service = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_cents: number;
  active: boolean;
  position: number;
};

function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function ServicosPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState(30);
  const [priceReais, setPriceReais] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/servicos");
    const data = await res.json();
    setServices(data.services ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function createService(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const priceCents = Math.round(Number(priceReais.replace(",", ".")) * 100);
    await fetch("/api/admin/servicos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        duration_minutes: duration,
        price_cents: priceCents,
        position: services.length
      })
    });
    setName("");
    setDescription("");
    setDuration(30);
    setPriceReais("");
    setSaving(false);
    load();
  }

  async function toggleActive(service: Service) {
    await fetch(`/api/admin/servicos/${service.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !service.active })
    });
    load();
  }

  async function deleteService(id: string) {
    if (!confirm("Excluir este serviço? Essa ação não pode ser desfeita.")) return;
    await fetch(`/api/admin/servicos/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold text-neutral-800">Serviços</h1>

      {loading && <p className="text-sm text-gray-500">Carregando...</p>}

      <div className="space-y-2">
        {services.map((service) => (
          <div
            key={service.id}
            className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-3"
          >
            <div>
              <p className={`font-medium ${service.active ? "text-gray-900" : "text-gray-400 line-through"}`}>
                {service.name}
              </p>
              <p className="text-sm text-gray-500">
                {service.duration_minutes} min · {formatBRL(service.price_cents)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => toggleActive(service)}
                className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200"
              >
                {service.active ? "Desativar" : "Ativar"}
              </button>
              <button
                onClick={() => deleteService(service.id)}
                className="rounded-lg bg-red-100 px-3 py-1.5 text-sm text-red-700 hover:bg-red-200"
              >
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>

      <h2 className="mb-2 mt-8 text-lg font-medium text-neutral-800">Novo serviço</h2>
      <form onSubmit={createService} className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-sm text-gray-600">Nome</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-600">Descrição (opcional)</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-sm text-gray-600">Duração (minutos)</label>
            <input
              required
              type="number"
              min={5}
              step={5}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-sm text-gray-600">Preço (R$)</label>
            <input
              required
              value={priceReais}
              onChange={(e) => setPriceReais(e.target.value)}
              placeholder="Ex: 50,00"
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-gold-600 px-4 py-2 font-medium text-white hover:bg-gold-700 disabled:opacity-60"
        >
          {saving ? "Salvando..." : "Adicionar serviço"}
        </button>
      </form>
    </div>
  );
}
