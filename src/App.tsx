import React, { useState } from 'react';
import { Home, BarChart3, Building2, Calculator, Menu, X } from 'lucide-react';
import PricePredictor from './components/PricePredictor';
import AnalysisApp from './components/AnalysisApp';
import RecommendApartments from './components/RecommendApartments';

type PageKey = 'home' | 'predictor' | 'analysis' | 'recommend';

const NAV_ITEMS: Array<{ key: PageKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'predictor', label: 'Price Predictor', icon: Calculator },
  { key: 'analysis', label: 'Analysis App', icon: BarChart3 },
  { key: 'recommend', label: 'Recommend Appartments', icon: Building2 },
];

export default function App() {
  const [activePage, setActivePage] = useState<PageKey>('home');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navigate = (page: PageKey) => {
    setActivePage(page);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-white text-[#31333F]">
      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4 py-3 bg-[#f0f2f6] border-b border-slate-200">
        <span className="font-semibold text-sm text-[#31333F]">Gurgaon Real Estate</span>
        <button
          type="button"
          onClick={() => setSidebarOpen((v) => !v)}
          className="p-1.5 rounded hover:bg-slate-200"
          aria-label="Toggle navigation"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 z-20 bg-black/30"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Streamlit-style sidebar */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-30 h-screen w-64 shrink-0 bg-[#f0f2f6] border-r border-slate-200 flex flex-col justify-between p-4 transition-transform md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="px-2 pt-2 pb-5 border-b border-slate-200/80 mb-4">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide">
              Navigation
            </h2>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const isActive = activePage === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => navigate(key)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors text-left ${
                    isActive
                      ? 'bg-white text-[#ff4b4b] font-semibold shadow-sm border border-slate-200/70'
                      : 'text-[#31333F] hover:bg-slate-200/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-6 px-3 py-2.5 rounded-md bg-[#d9f2e6] text-[#0b5d34] text-sm">
            Select a demo above.
          </div>
        </div>

        <div className="px-2 pt-4 border-t border-slate-200/80 text-xs text-slate-500">
          Gurgaon Real Estate Analytics App
        </div>
      </aside>

      {/* Main content area */}
      <main className="flex-1 min-w-0 pt-16 md:pt-0">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 md:py-12">
          {activePage === 'home' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#31333F]">
                  Welcome to Gurgaon Real Estate Analytics App
                </h1>
                <p className="mt-3 text-base text-slate-600 max-w-2xl">
                  Explore Gurgaon property prices, inspect market analytics across sectors, and
                  discover apartment recommendations based on location radius and feature
                  similarity.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <button
                  type="button"
                  onClick={() => navigate('predictor')}
                  className="text-left p-5 rounded-lg border border-slate-200 bg-white hover:border-[#ff4b4b]/60 hover:shadow-sm transition-all"
                >
                  <Calculator className="w-6 h-6 text-[#ff4b4b] mb-3" />
                  <h2 className="text-lg font-semibold">Price Predictor</h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Enter property details such as sector, bedrooms, area, and furnishing to
                    estimate the price range in Cr.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('analysis')}
                  className="text-left p-5 rounded-lg border border-slate-200 bg-white hover:border-[#ff4b4b]/60 hover:shadow-sm transition-all"
                >
                  <BarChart3 className="w-6 h-6 text-[#ff4b4b] mb-3" />
                  <h2 className="text-lg font-semibold">Analysis App</h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    View the sector price-per-sqft geomap, features wordcloud, area vs price
                    scatter, BHK charts, and price distributions.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('recommend')}
                  className="text-left p-5 rounded-lg border border-slate-200 bg-white hover:border-[#ff4b4b]/60 hover:shadow-sm transition-all"
                >
                  <Building2 className="w-6 h-6 text-[#ff4b4b] mb-3" />
                  <h2 className="text-lg font-semibold">Recommend Appartments</h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Search apartments within a chosen radius of any landmark and find the top 5
                    most similar societies.
                  </p>
                </button>
              </div>
            </div>
          )}

          {activePage === 'predictor' && <PricePredictor />}
          {activePage === 'analysis' && <AnalysisApp />}
          {activePage === 'recommend' && <RecommendApartments />}
        </div>
      </main>
    </div>
  );
}
