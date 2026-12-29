import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Sprout,
  User,
} from 'lucide-react';
import type { Language } from '../types';
import { IMAGES } from '../constants/images';

type AuthMode = 'login' | 'register' | 'forgot';

interface LoginPageProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onAuthenticated: (displayName: string, target?: 'dashboard' | 'assistant') => void;
}

function isValidIdentifier(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^[+]?[\d\s-]{10,14}$/;
  return emailRegex.test(trimmed) || phoneRegex.test(trimmed);
}

export const LoginPage: React.FC<LoginPageProps> = ({
  language,
  onLanguageChange,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [village, setVillage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const te = language === 'te';

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setResetSent(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'forgot') {
      if (!isValidIdentifier(identifier)) {
        setError(
          te
            ? 'దయచేసి సరైన ఇమెయిల్ లేదా 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.'
            : 'Please enter a valid email address or 10-digit mobile number.'
        );
        return;
      }
      setSubmitting(true);
      setTimeout(() => {
        setSubmitting(false);
        setResetSent(true);
      }, 450);
      return;
    }

    if (mode === 'register' && fullName.trim().length < 2) {
      setError(te ? 'దయచేసి మీ పూర్తి పేరు నమోదు చేయండి.' : 'Please enter your full name.');
      return;
    }

    if (!isValidIdentifier(identifier)) {
      setError(
        te
          ? 'దయచేసి సరైన ఇమెయిల్ లేదా మొబైల్ నంబర్ నమోదు చేయండి.'
          : 'Please enter a valid email address or mobile number.'
      );
      return;
    }

    if (password.length < 4) {
      setError(
        te
          ? 'పాస్‌వర్డ్ కనీసం 4 అక్షరాలు ఉండాలి.'
          : 'Password must be at least 4 characters long.'
      );
      return;
    }

    setSubmitting(true);
    const displayName =
      mode === 'register'
        ? fullName.trim()
        : identifier.includes('@')
          ? identifier.split('@')[0]
          : identifier.trim();

    setTimeout(() => {
      setSubmitting(false);
      onAuthenticated(displayName, 'assistant');
    }, 450);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F6F5E9] text-[#16241C]">
      {/* Left Side: Realistic agricultural landscape, mountains, crops & farmer */}
      <section className="relative lg:col-span-7 min-h-[260px] sm:min-h-[340px] lg:min-h-screen overflow-hidden bg-[#102D20]">
        <img
          src={IMAGES.hero}
          alt="Lush green terraced agricultural fields, misty mountains, crops, and farmers at sunrise"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-1000 hover:scale-[1.02]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,45,32,0.38) 0%, rgba(16,45,32,0.18) 42%, rgba(16,45,32,0.88) 100%)',
          }}
        />

        {/* Quiet top-left wordmark over photography */}
        <div className="relative z-10 p-6 sm:p-10 flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5 text-white">
            <span className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center">
              <Sprout className="w-5 h-5 text-[#A9BE9D]" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">Panta Mitra</span>
          </div>
        </div>

        {/* Bottom-left calm editorial statement */}
        <div className="absolute inset-x-0 bottom-0 z-10 p-6 sm:p-10 lg:p-14">
          <p className="text-sm font-medium text-[#A9BE9D] font-telugu mb-2">
            {te ? 'తెలివైన వ్యవసాయం... మెరుగైన భవిష్యత్తు!' : 'Cultivating smarter harvests together'}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.65rem] font-bold text-white leading-[1.12] max-w-xl">
            {te
              ? 'మీ పంటలకు, వాతావరణానికి నమ్మకమైన డిజిటల్ సహచరుడు.'
              : 'Live weather, crop disease answers, and market guidance in one place.'}
          </h1>
          <p className="hidden sm:block mt-3 text-sm text-[#DDE6D8] max-w-md leading-relaxed">
            {te
              ? 'తెలుగు మరియు ఇంగ్లీష్‌లో 5 సెకన్లలో పంట మరియు వ్యాధి ప్రశ్నలకు సమాధానాలు పొందండి.'
              : 'Built for Indian farmers with fast Telugu and English AI support for crop care and field decisions.'}
          </p>
        </div>
      </section>

      {/* Right Side: Clean soft cream / white login panel */}
      <section className="lg:col-span-5 flex flex-col justify-between bg-[#F6F5E9] px-5 sm:px-10 lg:px-12 py-8 lg:py-10">
        {/* Subtle language selector */}
        <div className="flex items-center justify-end">
          <div
            className="inline-flex items-center rounded-md border border-[#C9D3BE] bg-white p-0.5"
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                language === 'en' ? 'bg-[#173F2A] text-white' : 'text-[#4A5D52] hover:text-[#173F2A]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('te')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap font-telugu ${
                language === 'te' ? 'bg-[#173F2A] text-white' : 'text-[#4A5D52] hover:text-[#173F2A]'
              }`}
            >
              తెలుగు
            </button>
          </div>
        </div>

        {/* Form Container */}
        <div className="w-full max-w-md mx-auto my-auto py-8 animate-enter">
          <div className="bg-white rounded-2xl border border-[#DCE3D2] shadow-[0_12px_36px_-18px_rgba(16,45,32,0.16)] p-7 sm:p-9">
            {/* Brand Logo Header */}
            <div className="text-center mb-7">
              <div className="w-12 h-12 rounded-xl bg-[#E4ECE0] text-[#173F2A] flex items-center justify-center mx-auto mb-3.5">
                <Sprout className="w-6 h-6 text-[#4D8B55]" />
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#173F2A]">
                Panta Mitra <span aria-hidden="true">🌱</span>
              </h2>
              <p className="mt-1.5 text-sm text-[#4A5D52]">
                {te ? 'మీ తెలివైన వ్యవసాయ సహచరుడు' : 'Your Smart Farming Companion'}
              </p>
            </div>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4D8B55] hover:text-[#173F2A] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {te ? 'లాగిన్‌కు తిరిగి వెళ్లండి' : 'Back to login'}
              </button>
            )}

            {mode === 'forgot' && resetSent ? (
              <div className="rounded-xl bg-[#E4ECE0]/70 border border-[#C6D6BC] p-5 text-center space-y-3 animate-enter">
                <CheckCircle2 className="w-8 h-8 text-[#4D8B55] mx-auto" />
                <h3 className="font-display text-base font-bold text-[#173F2A]">
                  {te ? 'రీసెట్ అభ్యర్థన నమోదైంది' : 'Reset instructions ready'}
                </h3>
                <p className="text-xs text-[#4A5D52] leading-relaxed">
                  {te
                    ? `${identifier} కోసం పాస్‌వర్డ్ రీసెట్ దశలు సిద్ధమయ్యాయి (UI ప్రివ్యూ మోడ్).`
                    : `If an account exists for ${identifier}, password reset steps will be sent shortly (UI preview mode).`}
                </p>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="mt-2 inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#173F2A] text-white text-xs font-semibold hover:bg-[#102D20] cursor-pointer"
                >
                  {te ? 'లాగిన్ పేజీకి వెళ్లండి' : 'Return to Login'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="pm-name"
                        className="block text-xs font-semibold text-[#173F2A] mb-1.5"
                      >
                        {te ? 'పూర్తి పేరు' : 'Full Name'}
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#76877D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="pm-name"
                          type="text"
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={te ? 'ఉదా: వెంకట రెడ్డి' : 'e.g., Venkata Reddy'}
                          className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-[#C9D3BE] bg-[#FAFBF6] text-sm text-[#16241C] placeholder:text-[#86968C] focus:bg-white focus:outline-none focus:border-[#4D8B55] focus:ring-2 focus:ring-[#4D8B55]/15 transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="pm-village"
                        className="block text-xs font-semibold text-[#173F2A] mb-1.5"
                      >
                        {te ? 'గ్రామం / మండలం (ఐచ్ఛికం)' : 'Village / Mandal (optional)'}
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-[#76877D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="pm-village"
                          type="text"
                          value={village}
                          onChange={(e) => setVillage(e.target.value)}
                          placeholder={te ? 'ఉదా: నరసరావుపేట' : 'e.g., Narasaraopet'}
                          className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-[#C9D3BE] bg-[#FAFBF6] text-sm text-[#16241C] placeholder:text-[#86968C] focus:bg-white focus:outline-none focus:border-[#4D8B55] focus:ring-2 focus:ring-[#4D8B55]/15 transition-all"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="pm-identifier"
                    className="block text-xs font-semibold text-[#173F2A] mb-1.5"
                  >
                    {te ? 'ఇమెయిల్ లేదా మొబైల్ నంబర్' : 'Email or Mobile Number'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#76877D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="pm-identifier"
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={te ? 'name@email.com లేదా 9876543210' : 'name@email.com or 9876543210'}
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-[#C9D3BE] bg-[#FAFBF6] text-sm text-[#16241C] placeholder:text-[#86968C] focus:bg-white focus:outline-none focus:border-[#4D8B55] focus:ring-2 focus:ring-[#4D8B55]/15 transition-all"
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="pm-password"
                        className="block text-xs font-semibold text-[#173F2A]"
                      >
                        {te ? 'పాస్‌వర్డ్' : 'Password'}
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-medium text-[#4D8B55] hover:text-[#173F2A] hover:underline underline-offset-2 cursor-pointer"
                        >
                          {te ? 'పాస్‌వర్డ్ మర్చిపోయారా?' : 'Forgot Password?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#76877D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="pm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={te ? 'మీ పాస్‌వర్డ్ నమోదు చేయండి' : 'Enter your password'}
                        className="w-full h-11 pl-10 pr-11 rounded-lg border border-[#C9D3BE] bg-[#FAFBF6] text-sm text-[#16241C] placeholder:text-[#86968C] focus:bg-white focus:outline-none focus:border-[#4D8B55] focus:ring-2 focus:ring-[#4D8B55]/15 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[#5F7267] hover:text-[#173F2A] hover:bg-[#E4ECE0]/60 transition-colors cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'login' && (
                  <label className="flex items-center gap-2 text-xs text-[#4A5D52] select-none cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-[#C9D3BE] accent-[#173F2A] cursor-pointer"
                    />
                    <span>{te ? 'నన్ను గుర్తుంచుకో' : 'Remember this device'}</span>
                  </label>
                )}

                {error && (
                  <p className="text-xs text-[#8A1C1C] bg-[#FDF2F2] border border-[#EBC7C7] rounded-lg px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 mt-1 rounded-lg bg-[#173F2A] hover:bg-[#102D20] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {te ? 'ప్రాసెస్ అవుతోంది...' : 'Please wait...'}
                    </>
                  ) : mode === 'login' ? (
                    <>
                      {te ? 'లాగిన్ చేయండి' : 'Login'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : mode === 'register' ? (
                    <>
                      {te ? 'ఖాతా సృష్టించండి' : 'Create Account'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : te ? (
                    'రీసెట్ లింక్ పంపండి'
                  ) : (
                    'Send Reset Link'
                  )}
                </button>
              </form>
            )}

            {/* Divider + Register / Login Switch */}
            {mode !== 'forgot' && (
              <div className="mt-6 pt-5 border-t border-[#E6EBDC] text-center space-y-3">
                <p className="text-xs text-[#4A5D52]">
                  {mode === 'login' ? (
                    <>
                      {te ? 'కొత్త వినియోగదారులా?' : 'New to Panta Mitra?'}{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-semibold text-[#173F2A] hover:text-[#4D8B55] underline underline-offset-4 cursor-pointer"
                      >
                        {te ? 'నమోదు చేసుకోండి (Register)' : 'Register'}
                      </button>
                    </>
                  ) : (
                    <>
                      {te ? 'ఇప్పటికే ఖాతా ఉందా?' : 'Already have an account?'}{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-semibold text-[#173F2A] hover:text-[#4D8B55] underline underline-offset-4 cursor-pointer"
                      >
                        {te ? 'లాగిన్ చేయండి' : 'Login'}
                      </button>
                    </>
                  )}
                </p>

                <button
                  type="button"
                  onClick={() => onAuthenticated(te ? 'అతిథి రైతు' : 'Guest Farmer', 'assistant')}
                  className="w-full py-2.5 rounded-lg border border-[#D7DEC9] bg-[#F6F5E9] hover:border-[#4D8B55] hover:bg-[#E4ECE0]/60 text-xs font-semibold text-[#173F2A] transition-colors cursor-pointer"
                >
                  {te ? 'నేరుగా AI సహాయకుడిని తెరవండి' : 'Open AI Assistant directly'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Quiet footer note */}
        <div className="text-center text-xs text-[#5F7267]">
          © 2026 Panta Mitra · {te ? 'మీ తెలివైన వ్యవసాయ సహచరుడు' : 'Your Smart Farming Companion'}
        </div>
      </section>
    </div>
  );
};
