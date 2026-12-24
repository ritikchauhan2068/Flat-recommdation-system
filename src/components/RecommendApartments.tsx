import React, { useEffect, useState } from 'react';
import type { NearbyResult, SimilarApartment } from '../types';

export default function RecommendApartments() {
  const [locations, setLocations] = useState<string[]>([]);
  const [apartments, setApartments] = useState<string[]>([]);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [radius, setRadius] = useState('5');
  const [nearbyResults, setNearbyResults] = useState<NearbyResult[] | null>(null);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const [selectedApartment, setSelectedApartment] = useState('');
  const [recommendations, setRecommendations] = useState<SimilarApartment[] | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [recommending, setRecommending] = useState(false);

  useEffect(() => {
    fetch('/api/recommend/meta')
      .then((res) => res.json())
      .then((data) => {
        const locs: string[] = data.locations ?? [];
        const apts: string[] = data.apartments ?? [];
        setLocations(locs);
        setApartments(apts);
        if (locs.length > 0) setSelectedLocation(locs[0]);
        if (apts.includes('DLF The Camellias')) {
          setSelectedApartment('DLF The Camellias');
        } else if (apts.length > 0) {
          setSelectedApartment(apts[0]);
        }
      })
      .catch(() => {
        setNearbyError('Failed to load locations list.');
      });
  }, []);

  const handleSearch = async () => {
    setNearbyError(null);
    setNearbyResults(null);
    const radiusNum = Number(radius);
    if (!Number.isFinite(radiusNum) || radiusNum < 0) {
      setNearbyError('Please enter a valid radius in km.');
      return;
    }

    setSearching(true);
    try {
      const res = await fetch(
        `/api/recommend/nearby?location=${encodeURIComponent(selectedLocation)}&radius=${radiusNum}`
      );
      const data = await res.json();
      if (!res.ok) {
        setNearbyError(data.error ?? 'Search failed.');
      } else {
        setNearbyResults(data.results ?? []);
      }
    } catch {
      setNearbyError('Network error while searching nearby apartments.');
    } finally {
      setSearching(false);
    }
  };

  const handleRecommend = async () => {
    setRecError(null);
    setRecommendations(null);
    setRecommending(true);
    try {
      const res = await fetch(
        `/api/recommend/similar?apartment=${encodeURIComponent(selectedApartment)}&topN=5`
      );
      const data = await res.json();
      if (!res.ok) {
        setRecError(data.error ?? 'Recommendation failed.');
      } else {
        setRecommendations(data.recommendations ?? []);
      }
    } catch {
      setRecError('Network error while fetching recommendations.');
    } finally {
      setRecommending(false);
    }
  };

  return (
    <div className="space-y-12 max-w-3xl">
      {/* Section 1: Location + Radius */}
      <section className="space-y-4">
        <h1 className="text-3xl font-bold text-[#31333F]">Select Location and Radius</h1>

        <div className="space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Location</span>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">Radius in Kms</span>
            <input
              type="number"
              min="0"
              step="0.5"
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={handleSearch}
            disabled={searching || !selectedLocation}
            className="px-5 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-[#31333F] hover:border-[#ff4b4b] hover:text-[#ff4b4b] transition-colors disabled:opacity-50"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </div>

        {nearbyError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {nearbyError}
          </div>
        )}

        {nearbyResults !== null && (
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            {nearbyResults.length === 0 ? (
              <p className="text-sm text-slate-600">
                No apartments found within {radius} km of {selectedLocation}.
              </p>
            ) : (
              <ul className="space-y-1.5 font-mono text-sm text-[#31333F]">
                {nearbyResults.map((item) => (
                  <li key={item.propertyName}>
                    {item.propertyName} {item.distanceKm} kms
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Recommend Apartments */}
      <section className="space-y-4">
        <h2 className="text-3xl font-bold text-[#31333F]">Recommend Appartments</h2>

        <div className="space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-[#31333F] mb-1">
              Select an appartment
            </span>
            <select
              value={selectedApartment}
              onChange={(e) => setSelectedApartment(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-[#f0f2f6] px-3 py-2 text-sm focus:border-[#ff4b4b] focus:bg-white focus:outline-none"
            >
              {apartments.map((apt) => (
                <option key={apt} value={apt}>
                  {apt}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleRecommend}
            disabled={recommending || !selectedApartment}
            className="px-5 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-[#31333F] hover:border-[#ff4b4b] hover:text-[#ff4b4b] transition-colors disabled:opacity-50"
          >
            {recommending ? 'Recommending...' : 'Recommend'}
          </button>
        </div>

        {recError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {recError}
          </div>
        )}

        {recommendations !== null && (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f0f2f6] text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">PropertyName</th>
                  <th className="px-4 py-2.5 font-medium">SimilarityScore</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {recommendations.map((rec, idx) => (
                  <tr key={rec.propertyName} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-500">{idx}</td>
                    <td className="px-4 py-2.5 font-medium text-[#31333F]">{rec.propertyName}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-700">
                      {rec.similarityScore.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
