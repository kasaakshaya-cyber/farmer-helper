/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { AssistantPage } from './pages/AssistantPage';
import { DiagnosePage } from './pages/DiagnosePage';
import { WeatherPage } from './pages/WeatherPage';
import { CropsPage } from './pages/CropsPage';
import { MarketPage } from './pages/MarketPage';
import { OfficersPage } from './pages/OfficersPage';
import { ContactProfilePage } from './pages/ContactProfilePage';
import { LoginPage } from './pages/LoginPage';
import type { Language, PageRoute } from './types';

const VALID_ROUTES: PageRoute[] = [
  'login',
  'home',
  'dashboard',
  'assistant',
  'diagnose',
  'weather',
  'crops',
  'market',
  'officers',
  'contact',
];

function getInitialRoute(): PageRoute {
  if (typeof window === 'undefined') return 'login';
  const hash = window.location.hash.replace('#', '').trim() as PageRoute;
  return VALID_ROUTES.includes(hash) ? hash : 'login';
}

function getInitialLang(): Language {
  if (typeof window === 'undefined') return 'en';
  const stored = localStorage.getItem('farmer_helper_lang');
  return stored === 'te' ? 'te' : 'en';
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(getInitialRoute);
  const [language, setLanguage] = useState<Language>(getInitialLang);
  const [pendingPrompt, setPendingPrompt] = useState<string | undefined>(undefined);

  useEffect(() => {
    const onHashChange = () => setRoute(getInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = (next: PageRoute) => {
    setRoute(next);
    window.location.hash = next === 'login' ? '' : next;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    try {
      localStorage.setItem('farmer_helper_lang', lang);
    } catch {
      // ignore
    }
  };

  const openAssistantWithPrompt = (prompt: string) => {
    setPendingPrompt(prompt);
    handleNavigate('assistant');
  };

  if (route === 'login') {
    return (
      <LoginPage
        language={language}
        onLanguageChange={handleLanguageChange}
        onAuthenticated={(_name, target = 'assistant') => handleNavigate(target)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5E9] text-[#16241C]">
      <Navbar
        route={route}
        onNavigate={handleNavigate}
        language={language}
        onLanguageChange={handleLanguageChange}
      />

      <main className="flex-1">
        {route === 'home' && (
          <LandingPage
            language={language}
            onNavigate={handleNavigate}
            onOpenAssistantPrompt={openAssistantWithPrompt}
          />
        )}
        {route === 'dashboard' && (
          <DashboardPage language={language} onNavigate={handleNavigate} />
        )}
        {route === 'assistant' && (
          <AssistantPage
            language={language}
            initialPrompt={pendingPrompt}
            onConsumePrompt={() => setPendingPrompt(undefined)}
            onNavigate={handleNavigate}
          />
        )}
        {route === 'diagnose' && (
          <DiagnosePage
            language={language}
            onNavigate={handleNavigate}
            onAskFollowUp={openAssistantWithPrompt}
          />
        )}
        {route === 'weather' && <WeatherPage language={language} />}
        {route === 'crops' && <CropsPage language={language} />}
        {route === 'market' && <MarketPage language={language} />}
        {route === 'officers' && (
          <OfficersPage
            language={language}
            onAskOfficer={(mandal) =>
              openAssistantWithPrompt(
                language === 'te'
                  ? `${mandal} మండలంలో వ్యవసాయ అధికారి వివరాలు చెప్పు.`
                  : `Find the agriculture officer details for ${mandal} mandal.`
              )
            }
          />
        )}
        {route === 'contact' && (
          <ContactProfilePage
            language={language}
            onLanguageChange={handleLanguageChange}
          />
        )}
      </main>

      <Footer language={language} onNavigate={handleNavigate} />
    </div>
  );
}
