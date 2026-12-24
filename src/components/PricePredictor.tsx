import React, { useEffect, useState } from 'react';
import type { PriceOptions, PricePrediction } from '../types';

interface FormState {
  property_type: string;
  sector: string;
  bedRoom: number;
  bathroom: number;
  balcony: string;
  agePossession: string;
  built_up_area: string;
  servant_room: number;
  store_room: number;
  furnishing_type: string;
  luxury_category: string;
  floor_category: string;
}

export default function PricePredictor() {
  const [options, setOptions] = useState<PriceOptions | null>(null);
  const [metrics, setMetrics] = useState<{ maeCr: number; r2Log: number; samples: number } | null>(
    null
  );
  const [form, setForm] = useState<FormState | null>(null);
  const [result, setResult] = useState<PricePrediction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/price/options')
      .then((res) => res.json())
      .then((data) => {
        const opts: PriceOptions = data.options;
        setOptions(opts);
        setMetrics(data.metrics ?? null);
        setForm({
          property_type: opts.property_type[0] ?? 'flat',
          sector: opts.sector[0] ?? 'sector 1',
          bedRoom: opts.bedRoom[2] ?? opts.bedRoom[0] ?? 2,
          bathroom: opts.bathroom[1] ?? opts.bathroom[0] ?? 2,
          balcony: opts.balcony[2] ?? opts.balcony[0] ?? '2',
          agePossession: opts.agePossession[1] ?? opts.agePossession[0] ?? 'New Property',
          built_up_area: '1500',
          servant_room: 0,
          store_room: 0,
          furnishing_type: opts.furnishing_type[2] ?? opts.furnishing_type[0] ?? 'unfurnished',
          luxury_category: opts.luxury_category[2] ?? opts.luxury_category[0] ?? 'Medium',
          floor_category: opts.floor_category[2] ?? opts.floor_category[0] ?? 'Mid Floor',
        });
      })
      .catch(() => setError('Failed to load predictor options.'));
  }, []);

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setError(null);
    setResult(null);
    const areaNum = Number(form.built_up_area);
    if (!Number.isFinite(areaNum) || areaNum <= 0) {
      setError('Built Up Area must be greater than 0.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/price/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          built_up_area: areaNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Prediction failed.');
      } else {
        setResult(data);
      }
    } catch {
      setError('Network error while predicting price.');
    } finally {
      setLoading(false);
    }
  };

  if (!options || !form) {
    return (
      <div className="py-8 text-sm text-slate-500">
        {error ?? 'Loading price predictor inputs...'}
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold text-[#31333F] mb-6">Enter your inputs</h1>

      <form onSubmit={handlePredict} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Property Type</span>
            <select
              value={form.property_type}
              onChange={(e) => setForm({ ...form, property_type: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.property_type.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Sector</span>
            <select
              value={form.sector}
              onChange={(e) => setForm({ ...form, sector: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.sector.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">
              Number of Bedroom
            </span>
            <select
              value={form.bedRoom}
              onChange={(e) => setForm({ ...form, bedRoom: Number(e.target.value) })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.bedRoom.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">
              Number of Bathrooms
            </span>
            <select
              value={form.bathroom}
              onChange={(e) => setForm({ ...form, bathroom: Number(e.target.value) })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.bathroom.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Balconies</span>
            <select
              value={form.balcony}
              onChange={(e) => setForm({ ...form, balcony: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.balcony.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Property Age</span>
            <select
              value={form.agePossession}
              onChange={(e) => setForm({ ...form, agePossession: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.agePossession.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block sm:col-span-2">
            <span className="block text-sm font-medium text-[#31333F] mb-1">
              Built Up Area (sq. ft.)
            </span>
            <input
              type="number"
              min="1"
              step="any"
              value={form.built_up_area}
              onChange={(e) => setForm({ ...form, built_up_area: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Servant Room</span>
            <select
              value={form.servant_room}
              onChange={(e) => setForm({ ...form, servant_room: Number(e.target.value) })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.servant_room.map((v) => (
                <option key={v} value={v}>
                  {v.toFixed(1)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Store Room</span>
            <select
              value={form.store_room}
              onChange={(e) => setForm({ ...form, store_room: Number(e.target.value) })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.store_room.map((v) => (
                <option key={v} value={v}>
                  {v.toFixed(1)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Furnishing Type</span>
            <select
              value={form.furnishing_type}
              onChange={(e) => setForm({ ...form, furnishing_type: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.furnishing_type.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Luxury Category</span>
            <select
              value={form.luxury_category}
              onChange={(e) => setForm({ ...form, luxury_category: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.luxury_category.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="block sm:col-span-2">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Floor Category</span>
            <select
              value={form.floor_category}
              onChange={(e) => setForm({ ...form, floor_category: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {options.floor_category.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-[#31333F] hover:border-[#ff4b4b] hover:text-[#ff4b4b] transition-colors disabled:opacity-50"
        >
          {loading ? 'Predicting...' : 'Predict'}
        </button>
      </form>

      {error && (
        <div className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-4">
          <p className="text-base font-medium text-emerald-900">
            The price of the flat is between {result.low} Cr and {result.high} Cr
          </p>
          {metrics && (
            <p className="mt-1.5 text-xs text-emerald-800/80">
              Ridge regression model trained on {metrics.samples.toLocaleString()} Gurgaon
              properties (log R² = {metrics.r2Log}, holdout MAE = {metrics.maeCr} Cr).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
