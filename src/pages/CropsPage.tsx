import React, { useEffect, useState } from 'react';
import { Calendar, Droplets, Search, Sparkles, X } from 'lucide-react';
import type { CropRecord, Language } from '../types';
import { tr } from '../i18n';
import { CropVisual } from '../components/CropVisual';

interface CropsPageProps {
  language: Language;
}

const SOILS = ['All', 'Black Soil', 'Red Soil', 'Clay Loam', 'Loamy', 'Sandy Loam', 'Alluvial'];
const SEASONS = ['All', 'Kharif', 'Rabi', 'Zaid'];

export const CropsPage: React.FC<CropsPageProps> = ({ language }) => {
  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [search, setSearch] = useState('');
  const [seasonFilter, setSeasonFilter] = useState('All');
  const [soilFilter, setSoilFilter] = useState('All');
  const [selectedCrop, setSelectedCrop] = useState<CropRecord | null>(null);

  // Soil & Season Recommendation advisor
  const [advisorSoil, setAdvisorSoil] = useState('Black Soil');
  const [advisorSeason, setAdvisorSeason] = useState('Kharif');
  const [recommended, setRecommended] = useState<CropRecord[] | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (seasonFilter !== 'All') params.set('season', seasonFilter);
    if (soilFilter !== 'All') params.set('soil', soilFilter);
    fetch(`/api/crops?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setCrops(d.crops ?? []))
      .catch(() => {});
  }, [search, seasonFilter, soilFilter]);

  const runAdvisor = async () => {
    const res = await fetch(
      `/api/crops/recommend?soil_type=${encodeURIComponent(advisorSoil)}&season=${encodeURIComponent(advisorSeason)}`
    );
    if (res.ok) {
      const data = await res.json();
      setRecommended(data.recommendations ?? []);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-enter">
      <div className="border-b border-[#D7DEC9] pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#173F2A]">
          {tr(language, 'crops_title')}
        </h1>
        <p className="mt-1.5 text-sm text-[#4A5D52]">{tr(language, 'crops_subtitle')}</p>
      </div>

      {/* Soil & Season Recommendation Advisor */}
      <section className="rounded-xl bg-[#173F2A] text-[#F6F5E9] p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-md">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A9BE9D]" />
              {tr(language, 'advisor_title')}
            </h2>
            <p className="text-xs text-[#DDE6D8] mt-1">
              {language === 'te'
                ? 'మీ పొలం నేల మరియు సీజన్ ఎంచుకోండి.'
                : 'Select your field soil type and planting season for tailored regional matches.'}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-[#A9BE9D] mb-1">{tr(language, 'soil_type')}</label>
              <select
                value={advisorSoil}
                onChange={(e) => setAdvisorSoil(e.target.value)}
                className="h-10 px-3 rounded-lg bg-white text-[#16241C] text-sm font-medium focus:outline-none"
              >
                {SOILS.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A9BE9D] mb-1">{tr(language, 'season')}</label>
              <select
                value={advisorSeason}
                onChange={(e) => setAdvisorSeason(e.target.value)}
                className="h-10 px-3 rounded-lg bg-white text-[#16241C] text-sm font-medium focus:outline-none"
              >
                {SEASONS.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={runAdvisor}
              className="h-10 px-5 rounded-lg bg-[#F6F5E9] text-[#102D20] hover:bg-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {tr(language, 'recommend_btn')}
            </button>
          </div>
        </div>

        {recommended && (
          <div className="mt-5 pt-4 border-t border-white/15">
            {recommended.length === 0 ? (
              <p className="text-sm text-[#DDE6D8]">
                {language === 'te'
                  ? 'ఈ నేల మరియు సీజన్‌కు సరిపోయే పంటలు లేవు.'
                  : 'No direct crop matches found for this soil and season combination.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {recommended.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCrop(c)}
                    className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-left text-xs text-white cursor-pointer transition-colors"
                  >
                    <div className="font-semibold">
                      {language === 'te' ? `${c.telugu_name} (${c.name})` : c.name}
                    </div>
                    <div className="text-[#A9BE9D] mt-0.5">{c.duration_days}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#76877D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === 'te' ? 'పంట పేరు వెతకండి...' : 'Search crops...'}
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#C9D3BE] bg-white text-sm focus:outline-none focus:border-[#4D8B55]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            aria-label="Filter by season"
            className="h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#173F2A]"
          >
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? (language === 'te' ? 'అన్ని సీజన్లు' : 'All Seasons') : s}
              </option>
            ))}
          </select>
          <select
            value={soilFilter}
            onChange={(e) => setSoilFilter(e.target.value)}
            aria-label="Filter by soil"
            className="h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#173F2A]"
          >
            {SOILS.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? (language === 'te' ? 'అన్ని నేలలు' : 'All Soils') : s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Crop Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {crops.map((crop) => (
          <article
            key={crop.id}
            className="rounded-xl border border-[#D7DEC9] bg-white overflow-hidden flex flex-col hover:border-[#4D8B55] transition-colors"
          >
            <CropVisual
              cropIdOrName={crop.id}
              alt={`${crop.name} crop field`}
              className="w-full h-48 object-cover"
            />
            <div className="p-5 flex-1 flex flex-col">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-bold text-[#173F2A]">
                  {language === 'te' ? crop.telugu_name : crop.name}
                </h3>
                <span className="text-xs text-[#4D8B55] font-medium">
                  {crop.seasons.join(' · ')}
                </span>
              </div>
              <p className="mt-2 text-sm text-[#4A5D52] leading-relaxed line-clamp-3">
                {language === 'te' ? crop.summary_te : crop.summary}
              </p>

              <div className="mt-4 pt-4 border-t border-[#EEF2E7] space-y-2 text-xs text-[#16241C]">
                <div className="flex items-start gap-2">
                  <Droplets className="w-3.5 h-3.5 text-[#4D8B55] shrink-0 mt-0.5" />
                  <span>{language === 'te' ? crop.water_requirement_te : crop.water_requirement}</span>
                </div>
                <div className="flex items-center gap-2 text-[#4A5D52]">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>{language === 'te' ? crop.duration_te : crop.duration_days}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCrop(crop)}
                className="mt-5 w-full py-2.5 rounded-lg border border-[#C9D3BE] hover:bg-[#173F2A] hover:text-white hover:border-[#173F2A] text-xs font-semibold text-[#173F2A] transition-colors cursor-pointer"
              >
                {language === 'te' ? 'సాగు క్యాలెండర్ చూడండి' : 'View calendar & stages'}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Crop Detail / Calendar Modal */}
      {selectedCrop && (
        <div
          className="fixed inset-0 z-50 bg-[#102D20]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedCrop(null)}
        >
          <div
            className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-[#D7DEC9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <CropVisual
                cropIdOrName={selectedCrop.id}
                alt={selectedCrop.name}
                className="w-full h-52 object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedCrop(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#102D20]/80 text-white flex items-center justify-center cursor-pointer hover:bg-[#102D20]"
                aria-label="Close crop details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <div className="text-xs text-[#4D8B55] font-medium">
                  {selectedCrop.seasons.join(' / ')} · {selectedCrop.duration_days}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#173F2A] mt-0.5">
                  {selectedCrop.name} ({selectedCrop.telugu_name})
                </h2>
                <p className="mt-2 text-sm text-[#4A5D52]">
                  {language === 'te' ? selectedCrop.summary_te : selectedCrop.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-[#F6F5E9] p-4 rounded-lg border border-[#E2E8D8]">
                <div>
                  <div className="text-xs font-semibold text-[#173F2A]">{tr(language, 'soil_type')}</div>
                  <div className="mt-1 text-[#4A5D52]">
                    {language === 'te' ? selectedCrop.suitable_soil_te : selectedCrop.suitable_soil}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#173F2A]">
                    {language === 'te' ? 'నీటి అవసరం' : 'Water requirement'}
                  </div>
                  <div className="mt-1 text-[#4A5D52]">
                    {language === 'te' ? selectedCrop.water_requirement_te : selectedCrop.water_requirement}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-[#173F2A] mb-3">
                  {language === 'te' ? 'సాగు క్యాలెండర్ & పెరుగుదల దశలు' : 'Farming Calendar & Growth Stages'}
                </h3>
                <div className="divide-y divide-[#EEF2E7] border-t border-b border-[#EEF2E7]">
                  {selectedCrop.growth_stages.map((st, idx) => (
                    <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-5">
                      <span className="font-mono text-xs text-[#4D8B55] w-28 shrink-0">{st.days}</span>
                      <div>
                        <div className="text-sm font-semibold text-[#173F2A]">
                          {language === 'te' ? st.stage_te : st.stage}
                        </div>
                        <p className="text-xs text-[#4A5D52] mt-0.5">{st.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs text-[#4A5D52]">
                {tr(language, 'safety_note')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
