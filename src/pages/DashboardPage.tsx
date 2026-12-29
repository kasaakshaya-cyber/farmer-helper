import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CloudRain,
  Droplets,
  MapPin,
  Mic,
  Leaf,
  Sprout,
  Store,
  UserRound,
  Wind,
} from 'lucide-react';
import type {
  DiagnosisRecord,
  FarmerRecord,
  FieldRecord,
  Language,
  MarketPriceRecord,
  PageRoute,
  WeatherPayload,
} from '../types';
import { tr } from '../i18n';

interface DashboardPageProps {
  language: Language;
  onNavigate: (route: PageRoute) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ language, onNavigate }) => {
  const [weather, setWeather] = useState<WeatherPayload | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [marketRows, setMarketRows] = useState<MarketPriceRecord[]>([]);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [marketUpdated, setMarketUpdated] = useState<string | null>(null);
  const [farmer, setFarmer] = useState<FarmerRecord | null>(null);
  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [diagnoses, setDiagnoses] = useState<DiagnosisRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      setLoading(true);
      try {
        const farmRes = await fetch('/api/farm');
        const farmData = await farmRes.json();
        const village = farmData?.farmer?.village || 'Narasaraopet';
        if (active) {
          setFarmer(farmData.farmer ?? null);
          setFields(farmData.fields ?? []);
          setDiagnoses(farmData.diagnoses ?? []);
        }

        const [wxRes, mkRes] = await Promise.all([
          fetch(`/api/weather?place=${encodeURIComponent(village)}&days=7`),
          fetch('/api/markets?district=Guntur'),
        ]);

        if (active) {
          if (wxRes.ok) {
            setWeather(await wxRes.json());
            setWeatherError(null);
          } else {
            const err = await wxRes.json();
            setWeatherError(err.error || 'Weather unavailable');
          }
          const mkData = await mkRes.json();
          if (mkRes.ok) {
            setMarketRows((mkData.prices ?? []).slice(0, 6));
            setMarketUpdated(mkData.last_updated ?? null);
            setMarketError(null);
          } else {
            setMarketRows([]);
            setMarketUpdated(null);
            setMarketError(mkData.error || 'Live market data temporarily unavailable');
          }
        }
      } catch (err) {
        if (active) setWeatherError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAll();
    return () => {
      active = false;
    };
  }, []);

  const chartData = (weather?.forecast ?? []).map((d) => ({
    day: d.date.slice(5),
    rain: d.rain_probability,
    max: d.temp_max,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-enter">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D7DEC9] pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#173F2A]">
            {tr(language, 'dash_title')}
          </h1>
          <p className="mt-1.5 text-sm text-[#4A5D52]">{tr(language, 'dash_subtitle')}</p>
        </div>
        {farmer && (
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="text-left sm:text-right text-xs text-[#4A5D52] hover:text-[#173F2A] cursor-pointer"
          >
            <div className="font-semibold text-[#173F2A]">{farmer.name}</div>
            <div>
              {farmer.village} · {farmer.crops.join(', ')}
            </div>
          </button>
        )}
      </div>

      {/* Quick Actions Strip */}
      <section aria-label="Quick actions">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { route: 'assistant' as PageRoute, label: tr(language, 'nav_assistant'), icon: Mic, primary: true },
            { route: 'diagnose' as PageRoute, label: tr(language, 'nav_diagnose'), icon: Leaf },
            { route: 'weather' as PageRoute, label: tr(language, 'nav_weather'), icon: CloudRain },
            { route: 'market' as PageRoute, label: tr(language, 'nav_market'), icon: Store },
            { route: 'officers' as PageRoute, label: tr(language, 'nav_officers'), icon: UserRound },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.route}
                type="button"
                onClick={() => onNavigate(action.route)}
                className={`flex items-center gap-2.5 px-4 py-3.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  action.primary
                    ? 'bg-[#173F2A] text-white hover:bg-[#102D20]'
                    : 'bg-white border border-[#D7DEC9] text-[#173F2A] hover:border-[#4D8B55]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{action.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Weather Overview + 7-day Forecast Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-xl bg-[#173F2A] text-[#F6F5E9] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[#A9BE9D]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {weather ? `${weather.location}${weather.admin1 ? `, ${weather.admin1}` : ''}` : farmer?.village || 'Narasaraopet'}
              </span>
              <span>Open-Meteo</span>
            </div>

            {loading ? (
              <div className="mt-8 space-y-3">
                <div className="h-12 w-32 bg-white/10 rounded animate-pulse" />
                <div className="h-4 w-48 bg-white/10 rounded animate-pulse" />
              </div>
            ) : weatherError ? (
              <p className="mt-6 text-sm text-[#FDE68A]">{weatherError}</p>
            ) : weather ? (
              <>
                <div className="mt-6 flex items-baseline gap-3">
                  <span className="font-mono text-5xl font-semibold tabular-nums text-white">
                    {weather.current.temperature}°C
                  </span>
                  <span className="text-sm text-[#DDE6D8]">
                    {language === 'te' ? weather.current.condition_te : weather.current.condition}
                  </span>
                </div>

                <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-5 text-sm">
                  <div>
                    <div className="text-xs text-[#A9BE9D] flex items-center gap-1">
                      <Droplets className="w-3.5 h-3.5" />
                      {tr(language, 'humidity')}
                    </div>
                    <div className="mt-1 font-mono font-semibold tabular-nums text-white">
                      {weather.current.humidity}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#A9BE9D] flex items-center gap-1">
                      <Wind className="w-3.5 h-3.5" />
                      {tr(language, 'wind_speed')}
                    </div>
                    <div className="mt-1 font-mono font-semibold tabular-nums text-white">
                      {weather.current.wind_speed} km/h
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#A9BE9D] flex items-center gap-1">
                      <CloudRain className="w-3.5 h-3.5" />
                      {tr(language, 'rain_prob')}
                    </div>
                    <div className="mt-1 font-mono font-semibold tabular-nums text-white">
                      {weather.current.rain_probability_today}%
                    </div>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          {weather?.warnings && weather.warnings.length > 0 && (
            <div className="mt-6 pt-4 border-t border-white/15 flex items-start gap-2.5 text-xs text-[#FDE68A]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {language === 'te' ? weather.warnings[0].title_te : weather.warnings[0].title} —{' '}
                {tr(language, 'weather_warn_disclaimer')}
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-[#D7DEC9] bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-[#173F2A]">
              {tr(language, 'forecast_7d')} ({tr(language, 'rain_prob')} %)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('weather')}
              className="text-xs font-semibold text-[#4D8B55] hover:text-[#173F2A] inline-flex items-center gap-1 cursor-pointer"
            >
              {language === 'te' ? 'పూర్తి వివరాలు' : 'Details'} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-56 w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6EBDC" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#4A5D52' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#4A5D52' }} axisLine={false} tickLine={false} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#102D20',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#F6F5E9',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [`${val}%`, tr(language, 'rain_prob')]}
                  />
                  <Bar dataKey="rain" fill="#4D8B55" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-[#4A5D52]">
                {loading ? 'Loading forecast...' : 'No forecast available'}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Market Overview + My Crops / Fields */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[#D7DEC9] bg-white overflow-hidden">
          <div className="p-5 border-b border-[#E6EBDC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#173F2A]">
                {tr(language, 'market_overview')} · Andhra Pradesh
              </h2>
              <p className="text-xs font-medium mt-0.5 text-[#4A5D52]">
                {marketError
                  ? <span className="text-[#9A5800]">{marketError}</span>
                  : `AGMARKNET (data.gov.in)${marketUpdated ? ` · ${new Date(marketUpdated).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('market')}
              className="text-xs font-semibold text-[#4D8B55] hover:text-[#173F2A] inline-flex items-center gap-1 cursor-pointer"
            >
              {language === 'te' ? 'పోల్చి చూడండి' : 'Compare'} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F6F5E9] text-left text-xs text-[#4A5D52] border-b border-[#E6EBDC]">
                  <th className="py-2.5 px-4 font-semibold">{language === 'te' ? 'పంట' : 'Crop'}</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{tr(language, 'min_price')}</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{tr(language, 'max_price')}</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{tr(language, 'modal_price')}</th>
                </tr>
              </thead>
              <tbody>
                {marketRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 px-4 text-center text-xs text-[#4A5D52]">
                      {loading
                        ? 'Loading live prices...'
                        : marketError || 'No live AGMARKNET records available today.'}
                    </td>
                  </tr>
                ) : (
                  marketRows.map((row, idx) => (
                    <tr key={`${row.commodity || row.crop}-${row.market}-${idx}`} className="border-b border-[#EEF2E7] hover:bg-[#FAFBF6]">
                      <td className="py-3 px-4 font-medium text-[#173F2A]">
                        {row.commodity || row.crop}
                        <span className="block text-xs font-normal text-[#4A5D52]">{row.market}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A5D52]">
                        ₹{row.min_price.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A5D52]">
                        ₹{row.max_price.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#173F2A]">
                        ₹{row.modal_price.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-[#D7DEC9] bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-[#173F2A]">
                {tr(language, 'my_crops')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="text-xs font-semibold text-[#4D8B55] hover:text-[#173F2A] cursor-pointer"
              >
                {language === 'te' ? 'సవరించండి' : 'Manage'}
              </button>
            </div>
            {fields.length === 0 ? (
              <p className="text-sm text-[#4A5D52]">
                {language === 'te' ? 'ఇంకా పొలాలు జోడించబడలేదు.' : 'No fields added yet.'}
              </p>
            ) : (
              <div className="divide-y divide-[#EEF2E7]">
                {fields.slice(0, 4).map((f) => (
                  <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Sprout className="w-4 h-4 text-[#4D8B55] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#173F2A] truncate">{f.crop}</div>
                        <div className="text-xs text-[#4A5D52] truncate">
                          {f.soil_type} · {f.sowing_date}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#D7DEC9] bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold text-[#173F2A]">
                {tr(language, 'diagnosis_history')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('diagnose')}
                className="text-xs font-semibold text-[#4D8B55] hover:text-[#173F2A] cursor-pointer"
              >
                {language === 'te' ? 'కొత్త పరీక్ష' : 'New scan'}
              </button>
            </div>
            {diagnoses.slice(0, 2).map((d) => (
              <div key={d.id} className="py-2.5 border-t border-[#EEF2E7] first:border-t-0">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-[#173F2A]">{d.result_json.crop}</span>
                  <span className="font-mono text-xs tabular-nums text-[#4D8B55]">
                    {Math.round(d.result_json.confidence * 100)}% confidence
                  </span>
                </div>
                <p className="text-xs text-[#4A5D52] mt-0.5">{d.result_json.likely_problem}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
