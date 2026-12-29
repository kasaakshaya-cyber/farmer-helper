import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { AlertTriangle, CloudRain, Droplets, MapPin, Search, Wind } from 'lucide-react';
import type { Language, WeatherPayload } from '../types';
import { tr } from '../i18n';

interface WeatherPageProps {
  language: Language;
}

const QUICK_PLACES = ['Narasaraopet', 'Guntur', 'Vijayawada', 'Chilakaluripet', 'Tenali'];

export const WeatherPage: React.FC<WeatherPageProps> = ({ language }) => {
  const [query, setQuery] = useState('Narasaraopet');
  const [weather, setWeather] = useState<WeatherPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWeather = async (place: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/weather?place=${encodeURIComponent(place)}&days=7`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Weather lookup failed.');
      setWeather(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch weather.');
      setWeather(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeather('Narasaraopet');
  }, []);

  const chartData = (weather?.forecast ?? []).map((d) => ({
    day: d.date.slice(5),
    max: d.temp_max,
    min: d.temp_min,
    rain: d.rain_probability,
    mm: d.precipitation_sum,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#D7DEC9] pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#173F2A]">
            {tr(language, 'nav_weather')}
          </h1>
          <p className="mt-1.5 text-sm text-[#4A5D52]">
            {language === 'te'
              ? 'Open-Meteo లైవ్ వాతావరణం మరియు 7 రోజుల వర్షపాతం అంచనా.'
              : 'Live forecasts and rainfall probability powered by the Open-Meteo API.'}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) loadWeather(query.trim());
          }}
          className="flex items-center gap-2 w-full md:w-auto"
        >
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-[#76877D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr(language, 'search_location')}
              className="w-full h-11 pl-9 pr-3 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#16241C] focus:outline-none focus:border-[#4D8B55]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 px-4 rounded-lg bg-[#173F2A] hover:bg-[#102D20] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            {tr(language, 'search_btn')}
          </button>
        </form>
      </div>

      {/* Quick location selector */}
      <div className="flex flex-wrap items-center gap-2">
        {QUICK_PLACES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setQuery(p);
              loadWeather(p);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
              weather?.location?.toLowerCase() === p.toLowerCase()
                ? 'bg-[#173F2A] text-white border-[#173F2A]'
                : 'bg-white text-[#4A5D52] border-[#D7DEC9] hover:border-[#4D8B55] hover:text-[#173F2A]'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] p-5 text-sm text-[#8A1C1C]">
          {error}
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-[#D7DEC9] animate-pulse" />
          ))}
        </div>
      )}

      {!loading && weather && (
        <>
          {/* Current Weather Hero Strip */}
          <div className="rounded-xl bg-[#173F2A] text-[#F6F5E9] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-sm text-[#A9BE9D]">
                <MapPin className="w-4 h-4" />
                {weather.location}
                {weather.admin1 ? `, ${weather.admin1}` : ''}
                {weather.country ? ` · ${weather.country}` : ''}
              </div>
              <div className="mt-2 flex items-baseline gap-4">
                <span className="font-mono text-5xl font-semibold tabular-nums text-white">
                  {weather.current.temperature}°C
                </span>
                <span className="text-lg text-[#E4ECE0]">
                  {language === 'te' ? weather.current.condition_te : weather.current.condition}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#A9BE9D]">
                {weather.source} · {weather.latitude.toFixed(2)}, {weather.longitude.toFixed(2)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-6 sm:gap-10 border-t lg:border-t-0 lg:border-l border-white/15 pt-5 lg:pt-0 lg:pl-10">
              <div>
                <div className="text-xs text-[#A9BE9D] flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5" /> {tr(language, 'humidity')}
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
                  {weather.current.humidity}%
                </div>
              </div>
              <div>
                <div className="text-xs text-[#A9BE9D] flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5" /> {tr(language, 'wind_speed')}
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
                  {weather.current.wind_speed} <span className="text-xs font-normal">km/h</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-[#A9BE9D] flex items-center gap-1">
                  <CloudRain className="w-3.5 h-3.5" /> {tr(language, 'rain_prob')}
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
                  {weather.current.rain_probability_today}%
                </div>
              </div>
            </div>
          </div>

          {/* Threshold-based Weather Warnings */}
          {weather.warnings && weather.warnings.length > 0 && (
            <div className="rounded-xl border border-[#E5C98B] bg-[#FFFBEB] p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#92400E]">
                <AlertTriangle className="w-4 h-4" />
                {language === 'te' ? 'వాతావరణ ఆధారిత హెచ్చరికలు' : 'Weather-based warnings'}
              </div>
              {weather.warnings.map((w, i) => (
                <div key={i} className="text-sm text-[#78350F]">
                  <span className="font-semibold">{language === 'te' ? w.title_te : w.title}: </span>
                  {language === 'te' ? w.message_te : w.message}
                </div>
              ))}
              <p className="text-xs text-[#92400E]/80">{tr(language, 'weather_warn_disclaimer')}</p>
            </div>
          )}

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-[#D7DEC9] bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#173F2A] mb-4">
                {language === 'te' ? '7 రోజుల ఉష్ణోగ్రత (°C)' : '7-Day Temperature Range (°C)'}
              </h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6EBDC" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#4A5D52' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#4A5D52' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#102D20', border: 'none', borderRadius: '8px', color: '#F6F5E9', fontSize: '12px' }}
                    />
                    <Area type="monotone" dataKey="max" name="Max °C" stroke="#173F2A" fill="#A9BE9D" fillOpacity={0.35} strokeWidth={2} />
                    <Area type="monotone" dataKey="min" name="Min °C" stroke="#4D8B55" fill="#E4ECE0" fillOpacity={0.25} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-[#D7DEC9] bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#173F2A] mb-4">
                {language === 'te' ? 'వర్షం అవకాశం (%)' : 'Daily Rain Probability (%)'}
              </h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6EBDC" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#4A5D52' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#4A5D52' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#102D20', border: 'none', borderRadius: '8px', color: '#F6F5E9', fontSize: '12px' }}
                      formatter={(val) => [`${val}%`, tr(language, 'rain_prob')]}
                    />
                    <Bar dataKey="rain" fill="#4D8B55" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 7-day table */}
          <div className="rounded-xl border border-[#D7DEC9] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F6F5E9] text-left text-xs text-[#4A5D52] border-b border-[#E6EBDC]">
                    <th className="py-3 px-4 font-semibold">{language === 'te' ? 'తేదీ' : 'Date'}</th>
                    <th className="py-3 px-4 font-semibold">{language === 'te' ? 'పరిస్థితి' : 'Condition'}</th>
                    <th className="py-3 px-4 font-semibold text-right">Min / Max</th>
                    <th className="py-3 px-4 font-semibold text-right">{tr(language, 'rain_prob')}</th>
                    <th className="py-3 px-4 font-semibold text-right">{language === 'te' ? 'వర్షపాతం' : 'Rainfall'}</th>
                    <th className="py-3 px-4 font-semibold text-right">{tr(language, 'wind_speed')}</th>
                  </tr>
                </thead>
                <tbody>
                  {weather.forecast.map((d) => (
                    <tr key={d.date} className="border-b border-[#EEF2E7] hover:bg-[#FAFBF6]">
                      <td className="py-3 px-4 font-mono tabular-nums text-[#173F2A]">{d.date}</td>
                      <td className="py-3 px-4 text-[#4A5D52]">{language === 'te' ? d.condition_te : d.condition}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#173F2A]">
                        {d.temp_min}° / {d.temp_max}°C
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4D8B55] font-semibold">
                        {d.rain_probability}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A5D52]">
                        {d.precipitation_sum} mm
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A5D52]">
                        {d.wind_speed_max} km/h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
