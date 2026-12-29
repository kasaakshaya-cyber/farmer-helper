import React, { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import type { Language, MarketComparison, MarketPriceRecord } from '../types';
import { tr } from '../i18n';

interface MarketPageProps {
  language: Language;
}

const CROPS = ['Chilli', 'Cotton', 'Paddy', 'Maize', 'Groundnut', 'Tomato'];
const AUTO_REFRESH_MS = 5 * 60 * 1000; // Refresh every 5 minutes

function formatUpdatedTime(iso: string | null, language: Language): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(language === 'te' ? 'te-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const MarketPage: React.FC<MarketPageProps> = ({ language }) => {
  const [selectedCrop, setSelectedCrop] = useState('Chilli');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [availableDistricts, setAvailableDistricts] = useState<string[]>([]);
  const [rows, setRows] = useState<MarketPriceRecord[]>([]);
  const [comparison, setComparison] = useState<MarketComparison | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorReason, setErrorReason] = useState<string | null>(null);

  const fetchLiveMarkets = useCallback(
    async (opts?: { forceRefresh?: boolean; background?: boolean }) => {
      if (opts?.background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const params = new URLSearchParams({ crop: selectedCrop });
      if (selectedDistrict !== 'All') params.set('district', selectedDistrict);
      if (opts?.forceRefresh) params.set('refresh', '1');

      try {
        const res = await fetch(`/api/markets?${params.toString()}`);
        const d = await res.json();
        if (!res.ok) {
          setRows([]);
          setComparison(null);
          setLastUpdated(null);
          setErrorReason(d.reason || null);
          setErrorMsg(d.error || 'Live market data temporarily unavailable');
          return;
        }
        setErrorMsg(null);
        setErrorReason(null);
        setRows(d.prices ?? []);
        setComparison(d.comparison ?? null);
        setLastUpdated(d.last_updated ?? null);
        if (Array.isArray(d.available_districts)) {
          setAvailableDistricts(d.available_districts);
        }
      } catch {
        setRows([]);
        setComparison(null);
        setLastUpdated(null);
        setErrorReason('network_error');
        setErrorMsg('Live market data temporarily unavailable');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedCrop, selectedDistrict]
  );

  useEffect(() => {
    fetchLiveMarkets();
  }, [fetchLiveMarkets]);

  // Periodic automatic refresh every 5 minutes
  useEffect(() => {
    const timer = window.setInterval(() => {
      fetchLiveMarkets({ forceRefresh: true, background: true });
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [fetchLiveMarkets]);

  const chartData = (comparison?.markets ?? []).slice(0, 10).map((m) => ({
    market: m.district ? `${m.market}` : m.market,
    Min: m.min_price,
    Modal: m.modal_price,
    Max: m.max_price,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-enter">
      <div className="border-b border-[#D7DEC9] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#173F2A]">
            {tr(language, 'market_title')}
          </h1>
          <p className="mt-1.5 text-sm text-[#4A5D52]">
            {language === 'te'
              ? 'ఆంధ్రప్రదేశ్ మార్కెట్లకు అధికారిక AGMARKNET (data.gov.in) లైవ్ క్వింటాల్ ధరలు.'
              : 'Live Andhra Pradesh mandi prices from Government of India AGMARKNET (data.gov.in).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#C9D3BE] bg-white text-xs text-[#4A5D52]">
            {errorMsg ? (
              <>
                <AlertCircle className="w-4 h-4 text-[#92400E] shrink-0" />
                <span className="font-semibold text-[#92400E]">
                  Live market data temporarily unavailable
                </span>
              </>
            ) : (
              <span>
                <span className="font-semibold text-[#173F2A]">AGMARKNET</span>
                {' · '}
                {language === 'te' ? 'చివరి అప్‌డేట్' : 'Last updated'}:{' '}
                <span className="font-mono tabular-nums text-[#173F2A]">
                  {formatUpdatedTime(lastUpdated, language)}
                </span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => fetchLiveMarkets({ forceRefresh: true, background: true })}
            disabled={loading || refreshing}
            aria-label="Refresh live market prices"
            className="h-9 px-3 rounded-lg border border-[#C9D3BE] bg-white text-xs font-semibold text-[#173F2A] hover:border-[#4D8B55] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {language === 'te' ? 'రిఫ్రెష్' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Filters (existing commodity tabs + district filter populated from API) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#ECEAD7]">
          {CROPS.map((crop) => (
            <button
              key={crop}
              type="button"
              onClick={() => setSelectedCrop(crop)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                selectedCrop === crop
                  ? 'bg-[#173F2A] text-white'
                  : 'text-[#4A5D52] hover:text-[#173F2A]'
              }`}
            >
              {crop}
            </button>
          ))}
        </div>

        <select
          value={selectedDistrict}
          onChange={(e) => setSelectedDistrict(e.target.value)}
          aria-label="Filter by district"
          className="h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm font-medium text-[#173F2A]"
        >
          <option value="All">
            {language === 'te' ? 'అన్ని జిల్లాలు' : 'All Districts'}
          </option>
          {availableDistricts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Unavailable error notice (never shows fake prices) */}
      {!loading && errorMsg && (
        <div className="rounded-xl border border-[#E5C98B] bg-[#FFFBEB] p-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#92400E] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-sm font-bold text-[#92400E]">
              Live market data temporarily unavailable
            </div>
            <p className="text-xs text-[#78350F] leading-relaxed">
              {errorReason === 'api_key_missing'
                ? 'Backend configuration requires a valid AGMARKNET_API_KEY in server Secrets (Settings > Secrets) for the official data.gov.in AGMARKNET dataset.'
                : 'Could not reach the official Government of India AGMARKNET API right now. Please try refreshing in a moment.'}
            </p>
          </div>
        </div>
      )}

      {/* Comparison summary */}
      {!errorMsg && comparison && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-xl bg-[#173F2A] text-[#F6F5E9] p-5">
            <div className="text-xs text-[#A9BE9D]">
              {language === 'te' ? 'అత్యధిక మోడల్ ధర' : 'Highest modal price'}
            </div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-white">
              ₹{comparison.highest.modal_price.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 text-xs text-[#DDE6D8]">
              {comparison.highest.market}
              {comparison.highest.district ? `, ${comparison.highest.district}` : ''} · ₹ / Quintal
            </div>
          </div>

          <div className="rounded-xl border border-[#D7DEC9] bg-white p-5">
            <div className="text-xs text-[#4A5D52]">
              {language === 'te' ? 'అత్యల్ప మోడల్ ధర' : 'Lowest modal price'}
            </div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#173F2A]">
              ₹{comparison.lowest.modal_price.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 text-xs text-[#4A5D52]">
              {comparison.lowest.market}
              {comparison.lowest.district ? `, ${comparison.lowest.district}` : ''} · ₹ / Quintal
            </div>
          </div>

          <div className="rounded-xl border border-[#D7DEC9] bg-white p-5">
            <div className="text-xs text-[#4A5D52]">
              {language === 'te' ? 'మార్కెట్ల మధ్య తేడా' : 'Price spread'}
            </div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#4D8B55]">
              ₹{comparison.spread.toLocaleString('en-IN')}
            </div>
            <div className="mt-1 text-xs text-[#4A5D52]">
              {language === 'te' ? `వచ్చిన తేదీ: ${comparison.data_date}` : `Arrival date: ${comparison.data_date}`}
            </div>
          </div>
        </div>
      )}

      {/* Comparison Bar Chart */}
      <div className="rounded-xl border border-[#D7DEC9] bg-white p-6">
        <h2 className="font-display text-lg font-bold text-[#173F2A] mb-4">
          {selectedCrop} —{' '}
          {language === 'te'
            ? 'ఆంధ్రప్రదేశ్ మార్కెట్ల ధరల పోలిక (₹/క్వింటాల్)'
            : 'Price comparison across markets (₹/Quintal)'}
        </h2>
        <div className="h-72 w-full">
          {loading ? (
            <div className="h-full flex items-center justify-center gap-2 text-sm text-[#4A5D52]">
              <Loader2 className="w-4 h-4 animate-spin text-[#4D8B55]" />
              {language === 'te' ? 'లైవ్ మార్కెట్ ధరలు లోడ్ అవుతున్నాయి...' : 'Loading live AGMARKNET prices...'}
            </div>
          ) : chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EBDC" vertical={false} />
                <XAxis dataKey="market" tick={{ fontSize: 12, fill: '#4A5D52' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#4A5D52' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#102D20', border: 'none', borderRadius: '8px', color: '#F6F5E9', fontSize: '12px' }}
                  formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Min" fill="#A9BE9D" radius={[4, 4, 0, 0]} maxBarSize={38} />
                <Bar dataKey="Modal" fill="#173F2A" radius={[4, 4, 0, 0]} maxBarSize={38} />
                <Bar dataKey="Max" fill="#4D8B55" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-[#4A5D52]">
              {errorMsg
                ? 'Live market data temporarily unavailable'
                : language === 'te'
                  ? 'ఈ ఫిల్టర్‌కు నేటి AGMARKNET రికార్డులు లేవు.'
                  : 'No live AGMARKNET arrival records found for this filter today.'}
            </div>
          )}
        </div>
      </div>

      {/* Price Table */}
      <div className="rounded-xl border border-[#D7DEC9] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F6F5E9] text-left text-xs text-[#4A5D52] border-b border-[#E6EBDC]">
                <th className="py-3 px-4 font-semibold">{language === 'te' ? 'పంట' : 'Commodity'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'te' ? 'జిల్లా' : 'District'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'te' ? 'మార్కెట్' : 'Market'}</th>
                <th className="py-3 px-4 font-semibold text-right">{tr(language, 'min_price')}</th>
                <th className="py-3 px-4 font-semibold text-right">{tr(language, 'modal_price')}</th>
                <th className="py-3 px-4 font-semibold text-right">{tr(language, 'max_price')}</th>
                <th className="py-3 px-4 font-semibold">{language === 'te' ? 'వచ్చిన తేదీ' : 'Arrival Date'}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-[#4A5D52]">
                    {language === 'te' ? 'లోడ్ అవుతోంది...' : 'Loading live prices...'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-[#4A5D52]">
                    {errorMsg
                      ? 'Live market data temporarily unavailable'
                      : language === 'te'
                        ? 'ఈ ఎంపికకు ధరల వివరాలు అందుబాటులో లేవు.'
                        : 'No live market records available for this selection.'}
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={`${r.commodity || r.crop}-${r.market}-${r.variety || idx}-${idx}`} className="border-b border-[#EEF2E7] hover:bg-[#FAFBF6]">
                    <td className="py-3 px-4 font-semibold text-[#173F2A]">
                      {r.commodity || r.crop}
                      {r.variety ? <span className="block text-xs font-normal text-[#4A5D52]">{r.variety}</span> : null}
                    </td>
                    <td className="py-3 px-4 text-[#4A5D52]">{r.district || '—'}</td>
                    <td className="py-3 px-4 text-[#16241C]">{r.market}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A5D52]">
                      ₹{r.min_price.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#173F2A]">
                      ₹{r.modal_price.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A5D52]">
                      ₹{r.max_price.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#4A5D52]">
                      {r.arrival_date || r.data_date}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

