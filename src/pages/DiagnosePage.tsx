import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CloudRain,
  Code2,
  Loader2,
  MessageSquare,
  Leaf,
  Upload,
  UserRound,
} from 'lucide-react';
import type { DiagnosisRecord, DiagnosisResultJson, Language, PageRoute } from '../types';
import { tr } from '../i18n';

interface DiagnosePageProps {
  language: Language;
  onNavigate: (route: PageRoute) => void;
  onAskFollowUp: (prompt: string) => void;
}

const CROP_OPTIONS = ['Chilli', 'Cotton', 'Paddy', 'Maize', 'Groundnut', 'Tomato'];
const SOIL_OPTIONS = ['Black Soil', 'Red Soil', 'Clay Loam', 'Loamy', 'Sandy Loam', 'Alluvial'];

export const DiagnosePage: React.FC<DiagnosePageProps> = ({
  language,
  onNavigate,
  onAskFollowUp,
}) => {
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState('Chilli');
  const [village, setVillage] = useState('Narasaraopet');
  const [soilType, setSoilType] = useState('Black Soil');
  const [sowingDate, setSowingDate] = useState('2026-09-12');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiagnosisResultJson | null>(null);
  const [weatherMeta, setWeatherMeta] = useState<{
    location: string;
    temp: number;
    humidity: number;
    tomorrow_rain_prob: number;
  } | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [history, setHistory] = useState<DiagnosisRecord[]>([]);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadHistory = async () => {
    try {
      const res = await fetch('/api/farm');
      if (res.ok) {
        const data = await res.json();
        setHistory(data.diagnoses ?? []);
        if (data.farmer?.village) setVillage(data.farmer.village);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select a JPEG, PNG, or WebP leaf photograph.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Image is larger than 8 MB. Please choose a smaller photo.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setResult(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageDataUrl) {
      setError(
        language === 'te'
          ? 'దయచేసి ముందుగా ఆకు ఫోటోను అప్‌లోడ్ చేయండి.'
          : 'Please upload a leaf photo first.'
      );
      return;
    }
    setAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const resp = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl,
          crop,
          village,
          soil_type: soilType,
          sowing_date: sowingDate,
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Diagnosis failed.');
      }
      setResult(data.result);
      setWeatherMeta(data.weather ?? null);
      loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze leaf photo.');
    } finally {
      setAnalyzing(false);
    }
  };

  const confidencePct = result ? Math.round(result.confidence * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-enter">
      <div className="border-b border-[#D7DEC9] pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#173F2A]">
          {tr(language, 'diagnose_title')}
        </h1>
        <p className="mt-1.5 text-sm text-[#4A5D52] max-w-2xl">
          {tr(language, 'diagnose_subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Upload & Field Context Form */}
        <form onSubmit={handleAnalyze} className="lg:col-span-6 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFile(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`relative rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
              dragActive
                ? 'border-[#173F2A] bg-[#E4ECE0]'
                : 'border-[#B9C7AC] bg-white hover:border-[#4D8B55]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />

            {imageDataUrl ? (
              <div className="space-y-3">
                <img
                  src={imageDataUrl}
                  alt="Uploaded leaf for crop inspection"
                  className="max-h-72 mx-auto rounded-lg object-contain border border-[#D7DEC9]"
                />
                <p className="text-xs font-medium text-[#4D8B55]">
                  {language === 'te' ? 'వేరే ఫోటో ఎంచుకోవడానికి క్లిక్ చేయండి' : 'Click to replace photo'}
                </p>
              </div>
            ) : (
              <div className="py-10">
                <Upload className="w-8 h-8 mx-auto text-[#4D8B55] mb-3" />
                <p className="text-sm font-semibold text-[#173F2A]">
                  {tr(language, 'upload_prompt')}
                </p>
                <p className="text-xs text-[#4A5D52] mt-1">{tr(language, 'upload_hint')}</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-[#D7DEC9] bg-white p-5">
            <div>
              <label className="block text-xs font-semibold text-[#173F2A] mb-1.5">
                {language === 'te' ? 'పంట' : 'Crop'}
              </label>
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#16241C] focus:outline-none focus:border-[#4D8B55]"
              >
                {CROP_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#173F2A] mb-1.5">
                {tr(language, 'village_place')}
              </label>
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#16241C] focus:outline-none focus:border-[#4D8B55]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#173F2A] mb-1.5">
                {tr(language, 'soil_type')}
              </label>
              <select
                value={soilType}
                onChange={(e) => setSoilType(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#16241C] focus:outline-none focus:border-[#4D8B55]"
              >
                {SOIL_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#173F2A] mb-1.5">
                {language === 'te' ? 'విత్తిన తేదీ' : 'Sowing Date'}
              </label>
              <input
                type="date"
                value={sowingDate}
                onChange={(e) => setSowingDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#16241C] focus:outline-none focus:border-[#4D8B55]"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-sm text-[#8A1C1C]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={analyzing || !imageDataUrl}
            className="w-full h-12 rounded-lg bg-[#173F2A] hover:bg-[#102D20] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {tr(language, 'analyzing')}
              </>
            ) : (
              <>
                <Leaf className="w-4 h-4" />
                {tr(language, 'analyze_btn')}
              </>
            )}
          </button>

          <p className="text-xs text-[#4A5D52]">{tr(language, 'safety_note')}</p>
        </form>

        {/* Diagnosis Result Panel */}
        <div className="lg:col-span-6 space-y-5">
          {result ? (
            <div className="rounded-xl border border-[#D7DEC9] bg-white p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#EEF2E7] pb-4">
                <div>
                  <div className="text-xs text-[#4D8B55] font-medium">
                    {result.crop} · {result.language.toUpperCase()}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#173F2A] mt-0.5">
                    {result.likely_problem}
                  </h2>
                  {result.symptom_summary && (
                    <p className="text-sm text-[#4A5D52] mt-1">{result.symptom_summary}</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-[#4A5D52]">
                    {language === 'te' ? 'నమ్మకపు స్థాయి' : 'Confidence'}
                  </div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#173F2A]">
                    {confidencePct}%
                  </div>
                </div>
              </div>

              {/* Confidence bar */}
              <div className="h-2 w-full rounded-full bg-[#E6EBDC] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    result.low_confidence_warning ? 'bg-[#D97706]' : 'bg-[#4D8B55]'
                  }`}
                  style={{ width: `${confidencePct}%` }}
                />
              </div>

              {result.low_confidence_warning && (
                <div className="rounded-lg border border-[#E5C98B] bg-[#FFFBEB] p-4 flex items-start gap-2.5 text-sm text-[#92400E]">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{tr(language, 'low_conf_warning')}</span>
                </div>
              )}

              {/* Combined Live Weather Note */}
              <div className="rounded-lg bg-[#F6F5E9] border border-[#E2E8D8] p-4 flex items-start gap-3">
                <CloudRain className="w-5 h-5 text-[#173F2A] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-[#173F2A]">
                    {language === 'te' ? 'స్థానిక వాతావరణ సూచన' : 'Live weather note'}
                    {weatherMeta
                      ? ` · ${weatherMeta.location} (${weatherMeta.temp}°C, ${weatherMeta.tomorrow_rain_prob}% rain tomorrow)`
                      : ''}
                  </div>
                  <p className="text-sm text-[#4A5D52] mt-1">{result.weather_note}</p>
                </div>
              </div>

              {/* Next Steps */}
              <div>
                <h3 className="text-sm font-bold text-[#173F2A] mb-2">
                  {language === 'te' ? 'తదుపరి సురక్షిత చర్యలు' : 'Recommended next steps'}
                </h3>
                <ul className="space-y-2 text-sm text-[#16241C]">
                  {result.next_steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-[#4D8B55] mt-1">0{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-3 pt-3 border-t border-[#EEF2E7]">
                <button
                  type="button"
                  onClick={() =>
                    onAskFollowUp(
                      language === 'te'
                        ? `నా ${result.crop} ఆకులో "${result.likely_problem}" లక్షణాలు కనిపిస్తున్నాయి. ${village} వాతావరణం ప్రకారం నేను ఏ జాగ్రత్తలు తీసుకోవాలి?`
                        : `My ${result.crop} leaf shows likely "${result.likely_problem}". Considering ${village} weather and ${soilType}, what safe next steps should I take?`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#173F2A] text-white text-xs font-semibold hover:bg-[#102D20] cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {language === 'te' ? 'తదుపరి ప్రశ్న అడగండి' : 'Ask follow-up'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('officers')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#C9D3BE] bg-white text-[#173F2A] text-xs font-semibold hover:border-[#4D8B55] cursor-pointer"
                >
                  <UserRound className="w-3.5 h-3.5" />
                  {tr(language, 'nav_officers')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowJson((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium text-[#4A5D52] hover:text-[#173F2A] cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  {showJson ? 'Hide JSON' : 'View JSON'}
                </button>
              </div>

              {showJson && (
                <pre className="rounded-lg bg-[#102D20] text-[#E4ECE0] p-4 text-xs overflow-x-auto font-mono">
                  {JSON.stringify(
                    {
                      crop: result.crop,
                      likely_problem: result.likely_problem,
                      confidence: result.confidence,
                      weather_note: result.weather_note,
                      next_steps: result.next_steps,
                      language: result.language,
                    },
                    null,
                    2
                  )}
                </pre>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#D7DEC9] bg-white p-8 text-center">
              <Leaf className="w-10 h-10 text-[#A9BE9D] mx-auto mb-3" />
              <h2 className="font-display text-lg font-bold text-[#173F2A]">
                {language === 'te' ? 'విశ్లేషణ ఫలితం ఇక్కడ కనిపిస్తుంది' : 'Diagnosis report will appear here'}
              </h2>
              <p className="text-sm text-[#4A5D52] mt-1.5 max-w-sm mx-auto">
                {language === 'te'
                  ? 'పగటి వెలుతురులో తీసిన స్పష్టమైన ఆకు ఫోటోను అప్‌లోడ్ చేసి, వాతావరణంతో కలిపి సురక్షితమైన సూచనలు పొందండి.'
                  : 'We evaluate the leaf photo alongside your live village weather forecast and flag low-confidence scans honestly.'}
              </p>
            </div>
          )}

          {/* Diagnosis History */}
          {history.length > 0 && (
            <div className="rounded-xl border border-[#D7DEC9] bg-white p-5">
              <h3 className="font-display text-base font-bold text-[#173F2A] mb-3">
                {tr(language, 'diagnosis_history')}
              </h3>
              <div className="divide-y divide-[#EEF2E7]">
                {history.slice(0, 4).map((item) => (
                  <div key={item.id} className="py-3 flex items-center gap-3.5">
                    <img
                      src={item.image_url}
                      alt={item.result_json.crop}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-md object-cover border border-[#D7DEC9] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-[#173F2A] truncate">
                          {item.result_json.crop} — {item.result_json.likely_problem}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-[#4D8B55] shrink-0">
                          {Math.round(item.result_json.confidence * 100)}%
                        </span>
                      </div>
                      <div className="text-xs text-[#4A5D52] mt-0.5 truncate">
                        {item.village || 'Narasaraopet'} · {item.created_at.slice(0, 10)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
