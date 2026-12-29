import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { Language, PageRoute } from '../types';
import { tr } from '../i18n';

interface NavbarProps {
  route: PageRoute;
  onNavigate: (route: PageRoute) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
}

const PRIMARY_NAV: Array<{ id: PageRoute; key: string }> = [
  { id: 'dashboard', key: 'nav_dashboard' },
  { id: 'assistant', key: 'nav_assistant' },
  { id: 'diagnose', key: 'nav_diagnose' },
  { id: 'weather', key: 'nav_weather' },
  { id: 'market', key: 'nav_market' },
];

const MOBILE_NAV: Array<{ id: PageRoute; key: string }> = [
  { id: 'home', key: 'nav_home' },
  { id: 'dashboard', key: 'nav_dashboard' },
  { id: 'assistant', key: 'nav_assistant' },
  { id: 'diagnose', key: 'nav_diagnose' },
  { id: 'weather', key: 'nav_weather' },
  { id: 'crops', key: 'nav_crops' },
  { id: 'market', key: 'nav_market' },
  { id: 'officers', key: 'nav_officers' },
  { id: 'contact', key: 'nav_contact' },
  { id: 'login', key: 'nav_login' },
];

export const Navbar: React.FC<NavbarProps> = ({ route, onNavigate, language, onLanguageChange }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id: PageRoute) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F6F5E9]/95 backdrop-blur-sm border-b border-[#D7DEC9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-lg font-bold tracking-tight text-[#173F2A] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#102D20] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#173F2A]"
        >
          Panta Mitra
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
          {PRIMARY_NAV.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#173F2A] border-[#4D8B55]'
                    : 'text-[#4A5D52] border-transparent hover:text-[#173F2A] hover:border-[#A9BE9D]'
                }`}
              >
                {tr(language, item.key)}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language toggle + Primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            className="inline-flex items-center rounded-md border border-[#C9D3BE] bg-white p-0.5"
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                language === 'en' ? 'bg-[#173F2A] text-white' : 'text-[#4A5D52] hover:text-[#173F2A]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('te')}
              className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 font-telugu ${
                language === 'te' ? 'bg-[#173F2A] text-white' : 'text-[#4A5D52] hover:text-[#173F2A]'
              }`}
            >
              తెలుగు
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleNav('login')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[#173F2A] hover:bg-[#102D20] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {language === 'te' ? 'లాగిన్' : 'Login'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-[#C9D3BE] bg-white text-[#173F2A] cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#D7DEC9] bg-[#F6F5E9] px-4 py-3">
          <div className="grid grid-cols-2 gap-1.5">
            {MOBILE_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-left px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  route === item.id
                    ? 'bg-[#173F2A] text-white'
                    : 'text-[#16241C] hover:bg-[#E4ECE0]'
                }`}
              >
                {tr(language, item.key)}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
