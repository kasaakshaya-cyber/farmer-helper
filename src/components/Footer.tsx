import React from 'react';
import type { Language, PageRoute } from '../types';
import { tr } from '../i18n';

interface FooterProps {
  language: Language;
  onNavigate: (route: PageRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ language, onNavigate }) => {
  const links: Array<{ id: PageRoute; key: string }> = [
    { id: 'home', key: 'nav_home' },
    { id: 'dashboard', key: 'nav_dashboard' },
    { id: 'assistant', key: 'nav_assistant' },
    { id: 'diagnose', key: 'nav_diagnose' },
    { id: 'weather', key: 'nav_weather' },
    { id: 'crops', key: 'nav_crops' },
    { id: 'market', key: 'nav_market' },
    { id: 'officers', key: 'nav_officers' },
    { id: 'contact', key: 'nav_contact' },
  ];

  return (
    <footer className="border-t border-[#D7DEC9] bg-[#ECEAD7]/60 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
          <div className="max-w-sm">
            <div className="font-display text-lg font-bold text-[#173F2A]">Farmer Helper</div>
            <p className="mt-2 text-sm text-[#4A5D52] leading-relaxed">
              {language === 'te'
                ? 'తెలుగు మరియు ఇంగ్లీష్‌లో లైవ్ వాతావరణం, ఆకు పరీక్ష, పంట సూచనలు మరియు నమూనా మార్కెట్ ధరలతో స్మార్ట్ వ్యవసాయ సహచరుడు.'
                : 'Smart agriculture companion for Indian farmers with live Open-Meteo weather, leaf disease detection, crop planning, and bilingual voice assistance.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2.5 max-w-xl">
            {links.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="text-sm text-[#4A5D52] hover:text-[#173F2A] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                {tr(language, item.key)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#D7DEC9] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#4A5D52]">
          <span>© 2026 Farmer Helper · Open-Meteo weather &amp; MCP tool integration</span>
          <span>
            {language === 'te'
              ? 'మార్కెట్ ధరలు మరియు అధికారుల వివరాలు డెమో డేటా మాత్రమే.'
              : 'Market prices & officer contacts are clearly labeled demonstration data.'}
          </span>
        </div>
      </div>
    </footer>
  );
};
