import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import type { FieldRecord, Language } from '../types';
import { tr } from '../i18n';

interface ContactProfilePageProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
}

const CROP_CHOICES = ['Chilli', 'Cotton', 'Paddy', 'Maize', 'Groundnut', 'Tomato'];
const SOIL_CHOICES = ['Black Soil', 'Red Soil', 'Clay Loam', 'Loamy', 'Sandy Loam', 'Alluvial'];

export const ContactProfilePage: React.FC<ContactProfilePageProps> = ({
  language,
  onLanguageChange,
}) => {
  const [name, setName] = useState('');
  const [village, setVillage] = useState('');
  const [selectedCrops, setSelectedCrops] = useState<string[]>(['Chilli']);
  const [confirming, setConfirming] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [newCrop, setNewCrop] = useState('Chilli');
  const [newSoil, setNewSoil] = useState('Black Soil');
  const [newDate, setNewDate] = useState('2026-10-01');

  const [contactMsg, setContactMsg] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSent, setContactSent] = useState(false);

  const loadFarm = async () => {
    try {
      const res = await fetch('/api/farm');
      if (!res.ok) return;
      const data = await res.json();
      if (data.farmer) {
        setName(data.farmer.name);
        setVillage(data.farmer.village);
        setSelectedCrops(data.farmer.crops ?? []);
      }
      setFields(data.fields ?? []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadFarm();
  }, []);

  const toggleCrop = (crop: string) => {
    setSelectedCrops((prev) =>
      prev.includes(crop) ? prev.filter((c) => c !== crop) : [...prev, crop]
    );
  };

  const handleSaveConfirmed = async () => {
    setError(null);
    setSavedNotice(null);
    try {
      const res = await fetch('/api/farmers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, village, language, crops: selectedCrops }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save profile.');
      setConfirming(false);
      setSavedNotice(
        language === 'te' ? 'మీ రైతు ప్రొఫైల్ సేవ్ చేయబడింది.' : 'Farm profile saved successfully.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/fields', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crop: newCrop, soil_type: newSoil, sowing_date: newDate }),
    });
    if (res.ok) {
      loadFarm();
    }
  };

  const handleDeleteField = async (id: string) => {
    const res = await fetch(`/api/fields/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) loadFarm();
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail.includes('@') || contactMsg.trim().length < 5) return;
    setContactSent(true);
    setContactMsg('');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-enter">
      <div className="border-b border-[#D7DEC9] pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#173F2A]">
          {tr(language, 'profile_title')}
        </h1>
        <p className="mt-1.5 text-sm text-[#4A5D52]">{tr(language, 'profile_subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Farmer Profile Form with explicit confirmation step */}
        <section className="lg:col-span-6 rounded-xl border border-[#D7DEC9] bg-white p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#173F2A]">
            {language === 'te' ? 'రైతు వివరాలు' : 'Farmer Profile'}
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#173F2A] mb-1.5">
                {tr(language, 'farmer_name')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm focus:outline-none focus:border-[#4D8B55]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#173F2A] mb-1.5">
                {tr(language, 'village_place')}
              </label>
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#C9D3BE] bg-white text-sm focus:outline-none focus:border-[#4D8B55]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#173F2A] mb-1.5">
                {language === 'te' ? 'ప్రాధాన్య భాష' : 'Preferred Language'}
              </label>
              <div className="flex gap-2">
                {(['en', 'te'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onLanguageChange(lang)}
                    className={`px-4 py-2 rounded-md text-xs font-semibold border cursor-pointer ${
                      language === lang
                        ? 'bg-[#173F2A] text-white border-[#173F2A]'
                        : 'bg-white text-[#4A5D52] border-[#C9D3BE]'
                    }`}
                  >
                    {lang === 'en' ? 'English' : 'తెలుగు (Telugu)'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#173F2A] mb-1.5">
                {language === 'te' ? 'మీ పంటలు' : 'Selected Crops'}
              </label>
              <div className="flex flex-wrap gap-2">
                {CROP_CHOICES.map((c) => {
                  const active = selectedCrops.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCrop(c)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#E4ECE0] text-[#173F2A] border-[#4D8B55]'
                          : 'bg-white text-[#4A5D52] border-[#D7DEC9]'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {error && <p className="text-xs text-[#8A1C1C]">{error}</p>}
          {savedNotice && (
            <div className="flex items-center gap-2 text-xs text-[#173F2A] bg-[#E4ECE0] px-3.5 py-2.5 rounded-lg">
              <CheckCircle2 className="w-4 h-4 text-[#4D8B55]" />
              {savedNotice}
            </div>
          )}

          {!confirming ? (
            <button
              type="button"
              onClick={() => {
                setSavedNotice(null);
                setConfirming(true);
              }}
              className="w-full h-11 rounded-lg bg-[#173F2A] hover:bg-[#102D20] text-white text-sm font-semibold cursor-pointer"
            >
              {tr(language, 'save_profile')}
            </button>
          ) : (
            <div className="rounded-lg border border-[#E5C98B] bg-[#FFFBEB] p-4 space-y-3">
              <p className="text-xs text-[#78350F]">
                {language === 'te'
                  ? `ఈ వివరాలు సేవ్ చేయాలా? (${name} · ${village} · ${selectedCrops.join(', ')})`
                  : `Confirm saving your personal farm details? (${name} · ${village} · ${selectedCrops.join(', ')})`}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveConfirmed}
                  className="px-4 py-2 rounded-md bg-[#173F2A] text-white text-xs font-semibold cursor-pointer"
                >
                  {tr(language, 'confirm_save')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="px-4 py-2 rounded-md border border-[#C9D3BE] bg-white text-xs font-semibold text-[#4A5D52] cursor-pointer"
                >
                  {language === 'te' ? 'రద్దు' : 'Cancel'}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Fields Table + Feedback */}
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-xl border border-[#D7DEC9] bg-white p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#173F2A]">
              {tr(language, 'my_crops')}
            </h2>

            <div className="divide-y divide-[#EEF2E7]">
              {fields.map((f) => (
                <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#173F2A]">{f.crop}</div>
                    <div className="text-xs text-[#4A5D52]">
                      {f.soil_type} · {f.sowing_date}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteField(f.id)}
                    className="p-2 text-[#76877D] hover:text-[#B91C1C] cursor-pointer"
                    aria-label={`Remove ${f.crop} field`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddField} className="pt-4 border-t border-[#E6EBDC] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={newCrop}
                onChange={(e) => setNewCrop(e.target.value)}
                className="h-10 px-2.5 rounded-lg border border-[#C9D3BE] bg-white text-xs"
              >
                {CROP_CHOICES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={newSoil}
                onChange={(e) => setNewSoil(e.target.value)}
                className="h-10 px-2.5 rounded-lg border border-[#C9D3BE] bg-white text-xs"
              >
                {SOIL_CHOICES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="h-10 px-2.5 rounded-lg border border-[#C9D3BE] bg-white text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-3 h-10 rounded-lg border border-[#173F2A] text-[#173F2A] hover:bg-[#173F2A] hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr(language, 'add_field')}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-[#D7DEC9] bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#173F2A]">
              {language === 'te' ? 'సలహా / సంప్రదింపు' : 'Send Feedback'}
            </h2>
            {contactSent ? (
              <p className="text-sm text-[#173F2A] bg-[#E4ECE0] p-4 rounded-lg">
                {language === 'te'
                  ? 'మీ సందేశం నమోదైంది. ధన్యవాదాలు!'
                  : 'Thank you — your message has been noted for this demo.'}
              </p>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-3">
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="w-full h-10 px-3 rounded-lg border border-[#C9D3BE] text-sm focus:outline-none focus:border-[#4D8B55]"
                />
                <textarea
                  required
                  rows={3}
                  value={contactMsg}
                  onChange={(e) => setContactMsg(e.target.value)}
                  placeholder={language === 'te' ? 'మీ సూచన లేదా ప్రశ్న...' : 'Share feedback or feature suggestion...'}
                  className="w-full p-3 rounded-lg border border-[#C9D3BE] text-sm focus:outline-none focus:border-[#4D8B55]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#173F2A] text-white text-xs font-semibold hover:bg-[#102D20] cursor-pointer"
                >
                  {language === 'te' ? 'పంపండి' : 'Submit Message'}
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
