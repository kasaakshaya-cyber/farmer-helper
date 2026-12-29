import React from 'react';
import {
  ArrowRight,
  CloudRain,
  Mic,
  Leaf,
  Sprout,
  Store,
} from 'lucide-react';
import type { Language, PageRoute } from '../types';
import { tr } from '../i18n';
import { IMAGES } from '../constants/images';
import { CropVisual } from '../components/CropVisual';

interface LandingPageProps {
  language: Language;
  onNavigate: (route: PageRoute) => void;
  onOpenAssistantPrompt: (prompt: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  language,
  onNavigate,
  onOpenAssistantPrompt,
}) => {
  return (
    <div className="animate-enter">
      {/* Golden-hour full-bleed agricultural hero */}
      <section className="relative overflow-hidden bg-[#102D20] text-[#F6F5E9]">
        <img
          src={IMAGES.hero}
          alt="Terraced green Indian rice paddy fields at golden sunrise"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(16,45,32,0.92) 0%, rgba(23,63,42,0.78) 48%, rgba(16,45,32,0.42) 100%)',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-28 lg:py-36">
          <div className="max-w-2xl">
            <p className="text-sm sm:text-base font-medium tracking-wide text-[#A9BE9D] mb-4 font-telugu">
              {tr(language, 'hero_telugu_line')}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              {tr(language, 'hero_heading')}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#E4ECE0] leading-relaxed max-w-xl">
              {tr(language, 'hero_subtitle')}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#102D20] bg-[#F6F5E9] hover:bg-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                {tr(language, 'cta_explore')}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#4D8B55]/90 hover:bg-[#4D8B55] border border-[#A9BE9D]/40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Mic className="w-4 h-4" />
                {tr(language, 'cta_talk')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-14">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#173F2A]">
            {tr(language, 'feat_section_title')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Featured wide card: AI Voice Assistant */}
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="md:col-span-2 text-left group rounded-xl border border-[#D7DEC9] bg-white p-7 hover:border-[#4D8B55] transition-colors cursor-pointer"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="max-w-lg">
                <span className="text-xs font-medium text-[#4D8B55]">
                  {language === 'te' ? 'తెలుగు & ఇంగ్లీష్ వాయిస్' : 'Telugu & English Voice'}
                </span>
                <h3 className="mt-2 font-display text-2xl font-bold text-[#173F2A]">
                  {tr(language, 'feat_ai_title')}
                </h3>
                <p className="mt-2 text-sm text-[#4A5D52] leading-relaxed">
                  {tr(language, 'feat_ai_desc')}
                </p>
              </div>
              <div className="w-11 h-11 rounded-lg bg-[#E4ECE0] text-[#173F2A] flex items-center justify-center shrink-0">
                <Mic className="w-5 h-5" />
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#E6EBDC] flex flex-wrap gap-2">
              {(language === 'te'
                ? [
                    'రేపు నరసరావుపేటలో వర్షం పడుతుందా?',
                    'నా మిర్చి పంటకు నీళ్లు పెట్టాలా?',
                    'గుంటూరు, విజయవాడ మిర్చి ధరలు పోల్చు',
                  ]
                : [
                    'Will it rain in Narasaraopet tomorrow?',
                    'Should I water my chilli crop?',
                    'Compare chilli prices in Guntur and Vijayawada',
                  ]
              ).map((prompt) => (
                <span
                  key={prompt}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAssistantPrompt(prompt);
                  }}
                  className="text-xs text-[#173F2A] underline decoration-[#A9BE9D] underline-offset-4 hover:decoration-[#173F2A] pr-3 cursor-pointer"
                >
                  “{prompt}”
                </span>
              ))}
            </div>
          </button>

          {/* Weather Card */}
          <button
            type="button"
            onClick={() => onNavigate('weather')}
            className="text-left group rounded-xl border border-[#D7DEC9] bg-[#173F2A] text-[#F6F5E9] p-7 hover:bg-[#102D20] transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-lg bg-white/10 text-[#A9BE9D] flex items-center justify-center mb-5">
              <CloudRain className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-bold text-white">
              {tr(language, 'feat_weather_title')}
            </h3>
            <p className="mt-2 text-sm text-[#DDE6D8] leading-relaxed">
              {tr(language, 'feat_weather_desc')}
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#A9BE9D]">
              {tr(language, 'search_btn')} <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* Leaf Disease Detection */}
          <button
            type="button"
            onClick={() => onNavigate('diagnose')}
            className="text-left rounded-xl border border-[#D7DEC9] bg-white p-7 hover:border-[#4D8B55] transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded-lg bg-[#E4ECE0] text-[#173F2A] flex items-center justify-center mb-4">
              <Leaf className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#173F2A]">
              {tr(language, 'feat_doctor_title')}
            </h3>
            <p className="mt-2 text-sm text-[#4A5D52] leading-relaxed">
              {tr(language, 'feat_doctor_desc')}
            </p>
          </button>

          {/* Crop Intelligence */}
          <button
            type="button"
            onClick={() => onNavigate('crops')}
            className="text-left rounded-xl border border-[#D7DEC9] bg-white p-7 hover:border-[#4D8B55] transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded-lg bg-[#E4ECE0] text-[#173F2A] flex items-center justify-center mb-4">
              <Sprout className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#173F2A]">
              {tr(language, 'feat_crop_title')}
            </h3>
            <p className="mt-2 text-sm text-[#4A5D52] leading-relaxed">
              {tr(language, 'feat_crop_desc')}
            </p>
          </button>

          {/* Market Price Comparison */}
          <button
            type="button"
            onClick={() => onNavigate('market')}
            className="text-left rounded-xl border border-[#D7DEC9] bg-white p-7 hover:border-[#4D8B55] transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded-lg bg-[#E4ECE0] text-[#173F2A] flex items-center justify-center mb-4">
              <Store className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#173F2A]">
              {tr(language, 'feat_market_title')}
            </h3>
            <p className="mt-2 text-sm text-[#4A5D52] leading-relaxed">
              {tr(language, 'feat_market_desc')}
            </p>
          </button>
        </div>
      </section>

      {/* Regional Crop Showcase Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#173F2A]">
            {language === 'te' ? 'ప్రధాన ప్రాంతీయ పంటలు' : 'Regional crop guides'}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('crops')}
            className="text-sm font-semibold text-[#4D8B55] hover:text-[#173F2A] inline-flex items-center gap-1 cursor-pointer"
          >
            {language === 'te' ? 'అన్ని 6 పంటలు చూడండి' : 'View all 6 crops'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { id: 'chilli', en: 'Chilli', te: 'మిర్చి', note: 'Kharif · Black / Loamy soil' },
            { id: 'paddy', en: 'Paddy', te: 'వరి', note: 'Kharif & Rabi · Clay loam' },
            { id: 'cotton', en: 'Cotton', te: 'పత్తి', note: 'Kharif · Deep black soil' },
            { id: 'tomato', en: 'Tomato', te: 'టమాట', note: 'Year-round · Red sandy loam' },
          ].map((crop) => (
            <button
              key={crop.id}
              type="button"
              onClick={() => onNavigate('crops')}
              className="group text-left rounded-xl overflow-hidden border border-[#D7DEC9] bg-white hover:border-[#4D8B55] transition-colors cursor-pointer"
            >
              <div className="overflow-hidden">
                <CropVisual
                  cropIdOrName={crop.id}
                  alt={crop.en}
                  className="w-full h-44 object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4">
                <div className="font-display text-lg font-semibold text-[#173F2A]">
                  {language === 'te' ? crop.te : crop.en}
                </div>
                <div className="text-xs text-[#4A5D52] mt-1">{crop.note}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Editorial 3-step How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
        <div className="border-t border-[#D7DEC9] pt-14">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#173F2A] mb-8">
            {tr(language, 'how_title')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { t: 'how_step1_title', d: 'how_step1_desc' },
              { t: 'how_step2_title', d: 'how_step2_desc' },
              { t: 'how_step3_title', d: 'how_step3_desc' },
            ].map((step) => (
              <div key={step.t} className="space-y-2">
                <h3 className="font-display text-lg font-semibold text-[#173F2A]">
                  {tr(language, step.t)}
                </h3>
                <p className="text-sm text-[#4A5D52] leading-relaxed">{tr(language, step.d)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
