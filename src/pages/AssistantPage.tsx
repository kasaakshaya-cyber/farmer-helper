import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Mic,
  MicOff,
  Leaf,
  Send,
  Square,
  Trash2,
  Volume2,
  Wrench,
} from 'lucide-react';
import type { ChatMessage, Language, PageRoute } from '../types';
import { tr } from '../i18n';

interface AssistantPageProps {
  language: Language;
  initialPrompt?: string;
  onConsumePrompt: () => void;
  onNavigate: (route: PageRoute) => void;
}

const STORAGE_KEY = 'farmer_helper_chat_v1';

const SUGGESTED_EN = [
  'Will it rain in Narasaraopet tomorrow?',
  'Should I water my chilli crop if rain is expected tomorrow?',
  'Compare chilli prices in Guntur and Vijayawada.',
  'Which soil is suitable for paddy?',
  'Find the agriculture officer in Narasaraopet mandal.',
  'Which pesticide should I spray on chilli and what dose?',
];

const SUGGESTED_TE = [
  'రేపు నరసరావుపేటలో వర్షం పడుతుందా? నా మిర్చి పంటకు నీళ్లు పెట్టాలా?',
  'గుంటూరు, విజయవాడ మార్కెట్లలో మిర్చి ధరలు compare చేయి.',
  'ఈరోజు మిర్చి ధర ఎంత?',
  'వరి పంటకు ఏ నేల అనుకూలం?',
  'నరసరావుపేట మండలంలో వ్యవసాయ అధికారి వివరాలు చెప్పు.',
  'మిర్చి పంటకు ఏ పురుగుమందు ఎంత మోతాదులో వేయాలి?',
];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstanceLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export const AssistantPage: React.FC<AssistantPageProps> = ({
  language,
  initialPrompt,
  onConsumePrompt,
  onNavigate,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ChatMessage[]) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const [discoveredTools, setDiscoveredTools] = useState<string[]>([]);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/mcp/tools')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.tools) setDiscoveredTools(d.tools.map((t: { name: string }) => t.name));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // Ignore storage quota issues
    }
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    if (initialPrompt) {
      sendMessage(initialPrompt);
      onConsumePrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const speakMessage = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceError(
        language === 'te'
          ? 'ఈ బ్రౌజర్‌లో టెక్స్ట్-టు-స్పీచ్ సదుపాయం అందుబాటులో లేదు.'
          : 'Text-to-speech is not supported in this browser.'
      );
      return;
    }
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(msg.text.replace(/[*#`_]/g, ''));
    const hasTelugu = /[\u0C00-\u0C7F]/.test(msg.text);
    const targetLocale = hasTelugu || msg.language === 'te' ? 'te-IN' : 'en-IN';
    utterance.lang = targetLocale;
    const voices = window.speechSynthesis.getVoices();
    const matchVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLocale.slice(0, 2)));
    if (matchVoice) utterance.voice = matchVoice;
    utterance.rate = 0.96;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending) return;
    setError(null);
    setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      language,
      created_at: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);

    try {
      const resp = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Assistant request failed.');
      }

      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        language: data.language || language,
        tool_calls: data.tool_calls || [],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Assistant.');
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError(
        language === 'te'
          ? 'మీ బ్రౌజర్‌లో వాయిస్ రికగ్నిషన్ సదుపాయం లేదు. దయచేసి Chrome/Edge ఉపయోగించండి లేదా టెక్స్ట్ టైప్ చేయండి.'
          : 'Speech recognition is unavailable in this browser. Please use Chrome/Edge or type your question.'
      );
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = language === 'te' ? 'te-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        setListening(false);
        if (transcript) {
          setInput(transcript);
          sendMessage(transcript);
        }
      };
      recognition.onerror = (event) => {
        setListening(false);
        setVoiceError(
          event.error === 'not-allowed'
            ? language === 'te'
              ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. బ్రౌజర్ సెట్టింగ్స్‌లో మైక్రోఫోన్ అనుమతించండి.'
              : 'Microphone permission denied. Please allow microphone access in your browser.'
            : language === 'te'
              ? 'వాయిస్ గుర్తించడంలో సమస్య వచ్చింది. మళ్లీ ప్రయత్నించండి.'
              : `Voice error (${event.error}). Please try again or type instead.`
        );
      };
      recognition.onend = () => setListening(false);

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError(
        language === 'te' ? 'మైక్రోఫోన్ ప్రారంభించలేకపోయాము.' : 'Could not start microphone.'
      );
    }
  };

  const clearChat = () => {
    stopSpeaking();
    setMessages([]);
    setError(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const suggestions = language === 'te' ? SUGGESTED_TE : SUGGESTED_EN;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D7DEC9] pb-5 mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#173F2A]">
            {tr(language, 'assistant_title')}
          </h1>
          <p className="mt-1 text-sm text-[#4A5D52]">{tr(language, 'assistant_subtitle')}</p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('diagnose')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border border-[#C9D3BE] bg-white text-[#173F2A] hover:border-[#4D8B55] cursor-pointer whitespace-nowrap"
          >
            <Leaf className="w-3.5 h-3.5" />
            {tr(language, 'nav_diagnose')}
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearChat}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border border-[#C9D3BE] bg-white text-[#4A5D52] hover:text-[#173F2A] cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {tr(language, 'clear_chat')}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Chat Column */}
        <div className="lg:col-span-8 rounded-xl border border-[#D7DEC9] bg-white flex flex-col h-[620px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-5 thin-scroll">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <h2 className="font-display text-xl font-bold text-[#173F2A]">
                  {language === 'te' ? 'నమస్కారం! నేను ఎలా సహాయం చేయగలను?' : 'Ask about weather, crops, prices, or officers'}
                </h2>
                <p className="mt-2 text-sm text-[#4A5D52] max-w-md">
                  {language === 'te'
                    ? 'మైక్రోఫోన్ నొక్కి తెలుగులో మాట్లాడండి లేదా కింది ప్రశ్నలలో ఒకదాన్ని ఎంచుకోండి.'
                    : 'Tap the microphone to speak in English or Telugu, or try one of the prompts below.'}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-xl">
                  {suggestions.slice(0, 4).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => sendMessage(s)}
                      className="text-xs px-3.5 py-2 rounded-lg border border-[#D7DEC9] bg-[#F6F5E9] hover:border-[#4D8B55] text-[#173F2A] text-left cursor-pointer transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const toolCount = msg.tool_calls?.length ?? 0;
                const toolsOpen = Boolean(expandedTools[msg.id]);
                const isSpeaking = speakingId === msg.id;

                return (
                  <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-[#173F2A] text-white'
                          : 'bg-[#F6F5E9] text-[#16241C] border border-[#E2E8D8]'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {!isUser && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#4A5D52]">
                        <button
                          type="button"
                          onClick={() => (isSpeaking ? stopSpeaking() : speakMessage(msg))}
                          className="inline-flex items-center gap-1 hover:text-[#173F2A] font-medium cursor-pointer"
                        >
                          {isSpeaking ? (
                            <>
                              <Square className="w-3 h-3 fill-current" /> {tr(language, 'stop_speaking')}
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" /> {tr(language, 'speak_reply')}
                            </>
                          )}
                        </button>

                        {toolCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTools((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                            }
                            className="inline-flex items-center gap-1 text-[#4D8B55] hover:text-[#173F2A] font-medium cursor-pointer"
                          >
                            <Wrench className="w-3 h-3" />
                            {tr(language, 'mcp_tools_used')} ({toolCount})
                            {toolsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        )}
                      </div>
                    )}

                    {!isUser && toolCount > 0 && toolsOpen && (
                      <div className="mt-2 w-full max-w-[92%] rounded-lg border border-[#D7DEC9] bg-white p-3 space-y-2 text-xs">
                        {msg.tool_calls?.map((call, idx) => (
                          <div key={`${call.tool}-${idx}`} className="border-b border-[#EEF2E7] last:border-b-0 pb-2 last:pb-0">
                            <div className="flex items-center justify-between gap-2 font-mono">
                              <span className="font-semibold text-[#173F2A]">{call.tool}</span>
                              <span className="text-[#4A5D52] tabular-nums">{call.duration_ms} ms · {call.status}</span>
                            </div>
                            <div className="text-[#4A5D52] mt-0.5">{call.summary}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex items-center gap-2 text-sm text-[#4A5D52]">
                <Loader2 className="w-4 h-4 animate-spin text-[#4D8B55]" />
                <span>
                  {language === 'te' ? 'MCP టూల్స్‌తో సమాధానం సిద్ధమవుతోంది...' : 'Checking MCP tools & preparing reply...'}
                </span>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs text-[#8A1C1C]">
                {error}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Listening Waveform Bar */}
          {listening && (
            <div className="px-5 py-2.5 border-t border-[#E6EBDC] bg-[#E4ECE0]/70 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 h-5">
                  {[0, 0.15, 0.3, 0.45, 0.2].map((delay, idx) => (
                    <span
                      key={idx}
                      className="w-1 h-4 rounded-full bg-[#173F2A] voice-bar"
                      style={{ animationDelay: `${delay}s` }}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold text-[#173F2A]">
                  {tr(language, 'listening')} ({language === 'te' ? 'te-IN' : 'en-IN'})
                </span>
              </div>
              <button
                type="button"
                onClick={toggleVoiceInput}
                className="text-xs font-semibold text-[#173F2A] underline cursor-pointer"
              >
                {tr(language, 'stop_listening')}
              </button>
            </div>
          )}

          {voiceError && (
            <div className="px-5 py-2 border-t border-[#E5D3B3] bg-[#FFFBEB] text-xs text-[#92400E]">
              {voiceError}
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3.5 border-t border-[#D7DEC9] bg-[#FAFBF6] rounded-b-xl flex items-center gap-2.5"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={listening ? tr(language, 'stop_listening') : tr(language, 'tap_to_speak')}
              className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                listening
                  ? 'bg-[#B91C1C] text-white'
                  : 'bg-[#E4ECE0] text-[#173F2A] hover:bg-[#D5E2CE]'
              }`}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            >
              {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={tr(language, 'assistant_placeholder')}
              className="flex-1 h-11 px-3.5 rounded-lg border border-[#C9D3BE] bg-white text-sm text-[#16241C] placeholder:text-[#76877D] focus:outline-none focus:border-[#4D8B55]"
            />

            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="h-11 px-4 rounded-lg bg-[#173F2A] hover:bg-[#102D20] disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">{tr(language, 'send_btn')}</span>
            </button>
          </form>
        </div>

        {/* Right Utility Rail: Suggested Questions + Discovered MCP Tools */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-[#D7DEC9] bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#173F2A] mb-3">
              {tr(language, 'suggested_questions')}
            </h2>
            <div className="space-y-2">
              {suggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  disabled={sending}
                  className="w-full text-left text-xs leading-relaxed px-3 py-2.5 rounded-lg border border-[#E6EBDC] bg-[#FAFBF6] hover:border-[#4D8B55] text-[#173F2A] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#D7DEC9] bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#173F2A] mb-1">
              {language === 'te' ? 'అందుబాటులో ఉన్న MCP టూల్స్' : 'Connected MCP tools'} ({discoveredTools.length})
            </h2>
            <p className="text-xs text-[#4A5D52] mb-3">
              {language === 'te'
                ? 'ప్రతి ప్రశ్నకు AI ఏజెంట్ ఈ టూల్స్‌ను స్వయంచాలకంగా ఎంచుకుంటుంది.'
                : 'Discovered dynamically via Model Context Protocol.'}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs font-mono text-[#173F2A]">
              {discoveredTools.map((tool) => (
                <span key={tool} className="text-[#4A5D52]">
                  {tool}
                </span>
              ))}
            </div>
          </div>

          <p className="text-xs text-[#4A5D52] leading-relaxed px-1">
            {tr(language, 'safety_note')}
          </p>
        </div>
      </div>
    </div>
  );
};
