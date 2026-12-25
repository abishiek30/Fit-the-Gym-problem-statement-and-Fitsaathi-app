import React, { useEffect, useState } from 'react';
import {
  BULBUL_SPEAKERS,
  EXPERIENCE_LEVELS,
  FITNESS_GOALS,
  LANGUAGES,
  WORKOUT_DURATIONS,
} from '../lib/constants.js';
import DisclaimerBanner from '../components/DisclaimerBanner.jsx';
import { IconCheck, IconShield } from '../components/Icons.jsx';

export default function ProfilePage({ profile, health, session, onSaveProfile, onOpenAuth, onSignOut }) {
  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [goal, setGoal] = useState(profile?.fitness_goal || 'general_fitness');
  const [level, setLevel] = useState(profile?.experience_level || 'beginner');
  const [minutes, setMinutes] = useState(profile?.available_minutes || 30);
  const [language, setLanguage] = useState(profile?.preferred_language || 'en-IN');
  const [voice, setVoice] = useState(profile?.preferred_voice || 'shubh');
  const [limitations, setLimitations] = useState(profile?.limitations || '');
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name || '');
    setGoal(profile.fitness_goal || 'general_fitness');
    setLevel(profile.experience_level || 'beginner');
    setMinutes(profile.available_minutes || 30);
    setLanguage(profile.preferred_language || 'en-IN');
    setVoice(profile.preferred_voice || 'shubh');
    setLimitations(profile.limitations || '');
  }, [profile]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSavedOk(false);
    setSaving(true);
    try {
      await onSaveProfile({
        display_name: displayName.trim() || 'Fitness Explorer',
        fitness_goal: goal,
        experience_level: level,
        available_minutes: Number(minutes),
        preferred_language: language,
        preferred_voice: voice,
        limitations: limitations.trim(),
        onboarding_completed: true,
      });
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 3000);
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const sarvam = health?.integrations?.sarvam_ai;
  const db = health?.integrations?.database;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7"
        >
          <div>
            <h2 className="text-lg font-extrabold text-[#17241E]">Fitness Profile &amp; Voice Preferences</h2>
            <p className="text-xs text-[#52665E]">
              Used to personalize your AI Coach replies, workout routines, and Sarvam Bulbul voice defaults.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Display name</label>
              <input
                type="text"
                maxLength={80}
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3.5 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Fitness goal</label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              >
                {FITNESS_GOALS.map((g) => (
                  <option key={g.id} value={g.id}>{g.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Experience level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              >
                {EXPERIENCE_LEVELS.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Available workout time</label>
              <select
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="tabular-nums mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              >
                {WORKOUT_DURATIONS.map((m) => (
                  <option key={m} value={m}>{m} minutes / day</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Preferred language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.native})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Default Bulbul voice</label>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              >
                {BULBUL_SPEAKERS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} — {s.tone}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#17241E]">
              Movement preferences or limitations <span className="font-normal text-[#52665E]">(optional)</span>
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={limitations}
              onChange={(e) => setLimitations(e.target.value)}
              placeholder="e.g., Prefer low-impact movements, quiet home exercises"
              className="mt-1 w-full resize-none rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3.5 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#52665E]">
              <IconShield className="h-3.5 w-3.5 shrink-0 text-[#2D6A4F]" />
              Collects only the minimum preferences needed — avoid entering sensitive medical records.
            </p>
          </div>

          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#16392A] disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Preferences'}
            </button>
            {savedOk && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <IconCheck className="h-4 w-4" /> Saved
              </span>
            )}
          </div>
        </form>

        {/* Architecture & Integration Status */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
            <h3 className="text-base font-bold text-[#17241E]">System Integration Status</h3>
            <p className="mt-0.5 text-xs text-[#52665E]">
              Secret keys remain strictly server-side in <code className="rounded bg-[#F6F9F6] px-1">backend/.env</code>.
            </p>

            <div className="mt-4 space-y-2.5 text-xs">
              <StatusRow label="Flask Backend API" ok={health?.status === 'ok'} detail={health?.status === 'ok' ? 'Online' : 'Offline'} />
              <StatusRow
                label="Sarvam AI Coach & Planner"
                ok={Boolean(sarvam?.configured)}
                detail={sarvam?.configured ? `${sarvam.chat_model} / ${sarvam.planner_model}` : 'Demo fallback'}
              />
              <StatusRow
                label="Sarvam Saaras (Speech-to-Text)"
                ok={Boolean(sarvam?.configured)}
                detail={sarvam?.configured ? sarvam.stt_model : 'Add key to enable'}
              />
              <StatusRow
                label="Sarvam Bulbul (Text-to-Speech)"
                ok={Boolean(sarvam?.configured)}
                detail={sarvam?.configured ? sarvam.tts_model : 'Browser preview fallback'}
              />
              <StatusRow
                label="Database Persistence"
                ok={Boolean(db?.supabase_configured || health?.status === 'ok')}
                detail={session?.access_token ? 'Supabase Auth Active' : db?.supabase_configured ? 'Supabase Ready' : 'Local SQLite'}
              />
            </div>

            <div className="mt-5 flex gap-2">
              {session?.access_token ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full rounded-xl border border-[#DCE7DF] py-2 text-xs font-semibold text-[#17241E] hover:bg-red-50 hover:text-red-700"
                >
                  Sign out of Supabase
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full rounded-xl border border-[#DCE7DF] bg-[#EFF8F1] py-2 text-xs font-bold text-[#1B4332] hover:bg-[#D8F3DC]"
                >
                  Configure / Sign in with Supabase
                </button>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-[#DCE7DF] bg-[#F6F9F6] p-5 text-xs text-[#42564E]">
            {sarvam?.configured ? (
              <>
                <h3 className="text-sm font-bold text-[#1B4332]">Sarvam AI Ready</h3>
                <p className="mt-1 leading-relaxed">
                  Your Sarvam API key is active in <code className="rounded bg-white px-1 py-0.5">backend/.env</code>.
                  Coach chat, workout generation, Saaras speech-to-text, and Bulbul text-to-speech are all connected.
                </p>
                <p className="mt-2 text-[11px] text-[#52665E]">
                  Want cloud multi-device sync instead of Local SQLite? Run{' '}
                  <code className="rounded bg-white px-1 py-0.5">supabase/schema.sql</code> in Supabase, then add{' '}
                  <code className="rounded bg-white px-1 py-0.5">SUPABASE_URL</code> &amp;{' '}
                  <code className="rounded bg-white px-1 py-0.5">SUPABASE_ANON_KEY</code> to{' '}
                  <code className="rounded bg-white px-1 py-0.5">backend/.env</code> and{' '}
                  <code className="rounded bg-white px-1 py-0.5">VITE_SUPABASE_*</code> to{' '}
                  <code className="rounded bg-white px-1 py-0.5">frontend/.env</code>.
                </p>
              </>
            ) : (
              <>
                <h3 className="text-sm font-bold text-[#1B4332]">Quick Key Setup</h3>
                <p className="mt-1 leading-relaxed">
                  Copy <code className="rounded bg-white px-1 py-0.5">backend/.env.example</code> to{' '}
                  <code className="rounded bg-white px-1 py-0.5">backend/.env</code> and add:
                </p>
                <pre className="mt-2.5 overflow-x-auto rounded-xl bg-[#16392A] p-3 text-[11px] leading-relaxed text-[#D8F3DC]">
{`SARVAM_API_KEY=your_key_here
SARVAM_CHAT_MODEL=sarvam-105b-conversations
SARVAM_PLANNER_MODEL=sarvam-105b
SARVAM_STT_MODEL=saaras:v4
SARVAM_TTS_MODEL=bulbul:v3`}
                </pre>
                <p className="mt-2 text-[11px] text-[#52665E]">
                  Check the latest Sarvam hackathon page for eligible model identifiers before final submission.
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      <DisclaimerBanner />
    </div>
  );
}

function StatusRow({ label, ok, detail }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EDF3EF] bg-[#FAFCFA] px-3 py-2.5">
      <span className="font-semibold text-[#17241E]">{label}</span>
      <span
        className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
          ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
        }`}
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`} />
        <span className="truncate">{detail}</span>
      </span>
    </div>
  );
}
