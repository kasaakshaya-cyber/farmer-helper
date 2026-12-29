import React, { useEffect, useState } from 'react';
import { MapPin, Phone, UserRound } from 'lucide-react';
import type { Language, OfficerRecord } from '../types';
import { tr } from '../i18n';

interface OfficersPageProps {
  language: Language;
  onAskOfficer: (mandal: string) => void;
}

export const OfficersPage: React.FC<OfficersPageProps> = ({ language, onAskOfficer }) => {
  const [officers, setOfficers] = useState<OfficerRecord[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [districtFilter, setDistrictFilter] = useState('All');
  const [mandalQuery, setMandalQuery] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (districtFilter !== 'All') params.set('district', districtFilter);
    if (mandalQuery.trim()) params.set('mandal', mandalQuery.trim());

    fetch(`/api/officers?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setOfficers(d.officers ?? []);
        if (d.districts) setDistricts(d.districts);
      })
      .catch(() => {});
  }, [districtFilter, mandalQuery]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-enter">
      <div className="border-b border-[#D7DEC9] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#173F2A]">
            {tr(language, 'officers_title')}
          </h1>
          <p className="mt-1.5 text-sm text-[#4A5D52]">{tr(language, 'officers_subtitle')}</p>
        </div>
        <span className="text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#E5C98B] px-3.5 py-2 rounded-lg">
          {tr(language, 'officer_demo_banner')}
        </span>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          aria-label="Filter by district"
          className="h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#173F2A]"
        >
          <option value="All">{language === 'te' ? 'అన్ని జిల్లాలు' : 'All Districts'}</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={mandalQuery}
          onChange={(e) => setMandalQuery(e.target.value)}
          placeholder={language === 'te' ? 'మండలం పేరు వెతకండి...' : 'Filter by mandal...'}
          className="h-10 px-3.5 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#16241C] w-64 focus:outline-none focus:border-[#4D8B55]"
        />
      </div>

      {officers.length === 0 ? (
        <div className="rounded-xl border border-[#D7DEC9] bg-white p-8 text-center text-sm text-[#4A5D52]">
          {language === 'te'
            ? 'ఈ మండలానికి నమూనా అధికారుల వివరాలు దొరకలేదు.'
            : 'No sample officers matched that filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {officers.map((off) => (
            <div
              key={off.id}
              className="rounded-xl border border-[#D7DEC9] bg-white p-6 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="text-xs font-medium text-[#4D8B55]">
                  {off.district} · {off.mandal}
                </div>
                <h2 className="mt-1 font-display text-lg font-bold text-[#173F2A] flex items-center gap-2">
                  <UserRound className="w-4 h-4 text-[#4D8B55] shrink-0" />
                  <span>{off.officer_name}</span>
                </h2>
                <p className="text-xs text-[#4A5D52] mt-0.5">{off.designation}</p>

                <div className="mt-4 pt-4 border-t border-[#EEF2E7] space-y-2.5 text-sm text-[#16241C]">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#4D8B55] shrink-0 mt-0.5" />
                    <span className="text-xs leading-relaxed text-[#4A5D52]">{off.office_address}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs text-[#173F2A]">
                    <Phone className="w-4 h-4 text-[#4D8B55] shrink-0" />
                    <span>{off.contact_number}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onAskOfficer(off.mandal)}
                className="w-full py-2.5 rounded-lg border border-[#C9D3BE] text-xs font-semibold text-[#173F2A] hover:bg-[#173F2A] hover:text-white hover:border-[#173F2A] transition-colors cursor-pointer"
              >
                {language === 'te' ? 'AI సహాయకుడిలో చూడండి' : 'Ask assistant about this mandal'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
