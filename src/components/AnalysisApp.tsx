import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import type { AnalyticsPayload, BoxPlotItem, SectorStat, WordItem } from '../types';

const BEDROOM_COLORS: Record<number, string> = {
  1: '#1f77b4',
  2: '#ff7f0e',
  3: '#2ca02c',
  4: '#d62728',
  5: '#9467bd',
  6: '#8c564b',
  7: '#e377c2',
  8: '#7f7f7f',
  9: '#bcbd22',
  10: '#17becf',
};

const PIE_COLORS = [
  '#636efa',
  '#ef553b',
  '#00cc96',
  '#ab63fa',
  '#ffa15a',
  '#19d3f3',
  '#ff6692',
  '#b6e880',
];

const WORD_COLORS = [
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#f472b6',
  '#a78bfa',
  '#fb923c',
  '#2dd4bf',
  '#e2e8f0',
];

function iceFireColor(t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped < 0.25) return '#3b4cc0';
  if (clamped < 0.5) return '#38bdf8';
  if (clamped < 0.75) return '#f59e0b';
  return '#dc2626';
}

function SectorMap({ sectors }: { sectors: SectorStat[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || sectors.length === 0) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const avgLat = sectors.reduce((s, x) => s + x.latitude, 0) / sectors.length;
    const avgLon = sectors.reduce((s, x) => s + x.longitude, 0) / sectors.length;

    const map = L.map(containerRef.current).setView([avgLat, avgLon], 11);
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const ppsfVals = sectors.map((s) => s.price_per_sqft);
    const minPpsf = Math.min(...ppsfVals);
    const maxPpsf = Math.max(...ppsfVals);
    const areaVals = sectors.map((s) => s.built_up_area);
    const minArea = Math.min(...areaVals);
    const maxArea = Math.max(...areaVals);

    for (const s of sectors) {
      const pNorm = (s.price_per_sqft - minPpsf) / (maxPpsf - minPpsf || 1);
      const aNorm = (s.built_up_area - minArea) / (maxArea - minArea || 1);
      const color = iceFireColor(pNorm);
      const radius = 5 + aNorm * 14;

      L.circleMarker([s.latitude, s.longitude], {
        radius,
        fillColor: color,
        color: '#1e293b',
        weight: 0.8,
        opacity: 0.9,
        fillOpacity: 0.78,
      })
        .bindTooltip(
          `<div style="font-size:12px;line-height:1.4">
            <strong>${s.sector}</strong><br/>
            Price/Sqft: ₹${s.price_per_sqft.toLocaleString()}<br/>
            Avg Price: ₹${s.price} Cr<br/>
            Avg Area: ${s.built_up_area.toLocaleString()} sq.ft.
          </div>`
        )
        .addTo(map);
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [sectors]);

  return (
    <div>
      <div
        ref={containerRef}
        className="w-full h-[460px] rounded-lg border border-slate-200 overflow-hidden z-0"
      />
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="font-medium">Price per Sqft:</span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#3b4cc0] inline-block" /> Low
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#38bdf8] inline-block" /> Mid-Low
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#f59e0b] inline-block" /> Mid-High
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#dc2626] inline-block" /> High
        </span>
        <span className="ml-auto text-slate-500">Circle size = avg built-up area</span>
      </div>
    </div>
  );
}

function WordCloudPanel({ words }: { words: WordItem[] }) {
  const maxVal = words[0]?.value ?? 1;
  const minVal = words[words.length - 1]?.value ?? 1;

  // Deterministic shuffled display so high-frequency words sit toward the center feel
  const displayWords = useMemo(() => {
    const slice = words.slice(0, 75);
    return slice.map((w, idx) => ({
      ...w,
      size: Math.round(12 + ((w.value - minVal) / (maxVal - minVal || 1)) * 34),
      color: WORD_COLORS[idx % WORD_COLORS.length],
    }));
  }, [words, maxVal, minVal]);

  return (
    <div className="rounded-lg bg-black p-6 min-h-[300px] flex flex-wrap items-center justify-center gap-x-4 gap-y-2 overflow-hidden">
      {displayWords.map((w) => (
        <span
          key={w.text}
          title={`${w.text}: ${w.value.toLocaleString()} mentions`}
          style={{ fontSize: `${w.size}px`, color: w.color, lineHeight: 1.15 }}
          className="font-semibold tracking-tight cursor-default transition-opacity hover:opacity-75"
        >
          {w.text}
        </span>
      ))}
    </div>
  );
}

function BoxPlotSvg({ data }: { data: BoxPlotItem[] }) {
  if (data.length === 0) return null;
  const width = 680;
  const height = 320;
  const pad = { top: 24, right: 24, bottom: 42, left: 56 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const yMax = Math.ceil(Math.max(...data.map((d) => d.max)) * 1.1) || 10;
  const yScale = (val: number) => pad.top + innerH - (val / yMax) * innerH;
  const stepX = innerW / data.length;
  const boxW = Math.min(72, stepX * 0.45);
  const ticks = 5;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-w-3xl">
        {/* Grid lines */}
        {Array.from({ length: ticks + 1 }).map((_, i) => {
          const v = (i / ticks) * yMax;
          const y = yScale(v);
          return (
            <g key={i}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#64748b"
              >
                {v.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Y axis label */}
        <text
          x={14}
          y={height / 2}
          transform={`rotate(-90 14 ${height / 2})`}
          textAnchor="middle"
          fontSize="12"
          fill="#475569"
        >
          Price (Cr)
        </text>

        {data.map((d, idx) => {
          const cx = pad.left + stepX * idx + stepX / 2;
          const yMin = yScale(d.min);
          const yQ1 = yScale(d.q1);
          const yMed = yScale(d.median);
          const yQ3 = yScale(d.q3);
          const yMaxW = yScale(d.max);

          return (
            <g key={d.bedRoom}>
              <title>
                {`${d.bedRoom}: Min ${d.min} Cr | Q1 ${d.q1} Cr | Median ${d.median} Cr | Q3 ${d.q3} Cr | Max ${d.max} Cr (n=${d.count})`}
              </title>
              {/* Whisker line */}
              <line x1={cx} x2={cx} y1={yMin} y2={yMaxW} stroke="#636efa" strokeWidth="2" />
              <line
                x1={cx - boxW / 4}
                x2={cx + boxW / 4}
                y1={yMin}
                y2={yMin}
                stroke="#636efa"
                strokeWidth="2"
              />
              <line
                x1={cx - boxW / 4}
                x2={cx + boxW / 4}
                y1={yMaxW}
                y2={yMaxW}
                stroke="#636efa"
                strokeWidth="2"
              />
              {/* Box */}
              <rect
                x={cx - boxW / 2}
                y={yQ3}
                width={boxW}
                height={Math.max(2, yQ1 - yQ3)}
                fill="#636efa"
                fillOpacity="0.28"
                stroke="#636efa"
                strokeWidth="2"
              />
              {/* Median line */}
              <line
                x1={cx - boxW / 2}
                x2={cx + boxW / 2}
                y1={yMed}
                y2={yMed}
                stroke="#312e81"
                strokeWidth="2.5"
              />
              <text
                x={cx}
                y={height - pad.bottom + 20}
                textAnchor="middle"
                fontSize="12"
                fill="#334155"
              >
                {d.bedRoom}
              </text>
              <text
                x={cx}
                y={yQ3 - 6}
                textAnchor="middle"
                fontSize="10"
                fill="#475569"
              >
                med {d.median}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function AnalysisApp() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [propertyType, setPropertyType] = useState<'flat' | 'house'>('flat');
  const [selectedSector, setSelectedSector] = useState('overall');

  useEffect(() => {
    fetch('/api/analytics')
      .then((res) => res.json())
      .then((payload: AnalyticsPayload) => setData(payload))
      .catch(() => setError('Failed to load analytics data.'));
  }, []);

  const scatterByBedroom = useMemo(() => {
    if (!data) return [];
    const filtered = data.properties.filter(
      (p) => p.property_type === propertyType && p.built_up_area < 15000
    );
    const groups = new Map<number, Array<{ built_up_area: number; price: number; society: string; sector: string }>>();
    for (const p of filtered) {
      const b = Math.round(p.bedRoom);
      const list = groups.get(b) ?? [];
      list.push({
        built_up_area: p.built_up_area,
        price: p.price,
        society: p.society,
        sector: p.sector,
      });
      groups.set(b, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [data, propertyType]);

  const bhkPieData = useMemo(() => {
    if (!data) return [];
    const filtered =
      selectedSector === 'overall'
        ? data.properties
        : data.properties.filter((p) => p.sector === selectedSector);
    const counts = new Map<number, number>();
    for (const p of filtered) {
      const b = Math.round(p.bedRoom);
      counts.set(b, (counts.get(b) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([bhk, value]) => ({ name: `${bhk} BHK`, value }));
  }, [data, selectedSector]);

  if (!data) {
    return (
      <div className="py-8 text-sm text-slate-500">
        {error ?? 'Loading analytics charts and geomap...'}
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <h1 className="text-3xl font-bold text-[#31333F]">Analytics</h1>

      {/* 1. Sector Geomap */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[#31333F]">Sector Price per Sqft Geomap</h2>
        <SectorMap sectors={data.sectors} />
      </section>

      {/* 2. Features Wordcloud */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[#31333F]">Features Wordcloud</h2>
        <WordCloudPanel words={data.wordcloud} />
      </section>

      {/* 3. Area Vs Price */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[#31333F]">Area Vs Price</h2>
        <label className="block max-w-xs">
          <span className="block text-sm font-medium text-[#31333F] mb-1">
            Select Property Type
          </span>
          <select
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value as 'flat' | 'house')}
            className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
          >
            <option value="flat">flat</option>
            <option value="house">house</option>
          </select>
        </label>
        <div className="w-full h-[380px] rounded-lg border border-slate-200 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 16, right: 20, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                type="number"
                dataKey="built_up_area"
                name="Built Up Area"
                unit=" sqft"
                tick={{ fontSize: 11 }}
              />
              <YAxis
                type="number"
                dataKey="price"
                name="Price"
                unit=" Cr"
                tick={{ fontSize: 11 }}
              />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                formatter={(value, name) => {
                  const label = String(name ?? '');
                  return label === 'Price'
                    ? [`₹${value ?? ''} Cr`, label]
                    : [`${value ?? ''} sq.ft.`, label];
                }}
              />
              <Legend />
              {scatterByBedroom.map(([bhk, pts]) => (
                <Scatter
                  key={bhk}
                  name={`${bhk} BHK`}
                  data={pts}
                  fill={BEDROOM_COLORS[bhk] ?? '#64748b'}
                  fillOpacity={0.7}
                />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 4. BHK Pie Chart */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[#31333F]">BHK Pie Chart</h2>
        <label className="block max-w-xs">
          <span className="block text-sm font-medium text-[#31333F] mb-1">Select Sector</span>
          <select
            value={selectedSector}
            onChange={(e) => setSelectedSector(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
          >
            {data.sectorOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <div className="w-full h-[360px] rounded-lg border border-slate-200 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={bhkPieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={120}
                label={({ name, percent }) => `${name} (${((percent ?? 0) * 100).toFixed(0)}%)`}
              >
                {bhkPieData.map((entry, idx) => (
                  <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 5. Side by Side BHK price comparison */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[#31333F]">
          Side by Side BHK price comparison
        </h2>
        <div className="rounded-lg border border-slate-200 p-4">
          <BoxPlotSvg data={data.boxPlot} />
        </div>
      </section>

      {/* 6. Side by Side Distplot for property type */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-[#31333F]">
          Side by Side Distplot for property type
        </h2>
        <div className="w-full h-[340px] rounded-lg border border-slate-200 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.distPlot} margin={{ top: 16, right: 20, bottom: 16, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="price"
                tick={{ fontSize: 11 }}
                label={{ value: 'Price (Cr)', position: 'insideBottom', offset: -6, fontSize: 12 }}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Area
                type="monotone"
                dataKey="house"
                name="house"
                stroke="#1f77b4"
                fill="#1f77b4"
                fillOpacity={0.25}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="flat"
                name="flat"
                stroke="#ff7f0e"
                fill="#ff7f0e"
                fillOpacity={0.25}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
