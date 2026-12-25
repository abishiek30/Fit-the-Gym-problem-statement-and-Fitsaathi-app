import React, { useState } from 'react';
import { EXPERIENCE_LEVELS, FITNESS_GOALS, LANGUAGES, WORKOUT_DURATIONS } from '../lib/constants.js';
import { IconCheck, IconHeartbeat, IconShield } from './Icons.jsx';

export default function OnboardingModal({ profile, onSave, onSkip }) {
  const [displayName, setDisplayName] = useState(profile?.display_name === 'Fitness Explorer' ? '' : profile?.display_name || '');
  const [goal, setGoal] = useState(profile?.fitness_goal || 'general_fitness');
  const [level, setLevel] = useState(profile?.experience_level || 'beginner');
  const [minutes, setMinutes] = useState(profile?.available_minutes || 30);
  const [language, setLanguage] = useState(profile?.preferred_language || 'en-IN');
  const [limitations, setLimitations] = useState(profile?.limitations || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave({
        display_name: displayName.trim() || 'Fitness Explorer',
        fitness_goal: goal,
        experience_level: level,
        available_minutes: Number(minutes),
        preferred_language: language,
        limitations: limitations.trim(),
        onboarding_completed: true,
      });
    } catch (err) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F291E]/55 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1B4332] text-[#74C69D]">
            <IconHeartbeat className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#17241E]">Welcome to FitSaathi AI</h2>
            <p className="text-sm text-[#52665E]">Quick setup to tailor your starter workouts and daily habits.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#17241E]">Your name</label>
            <input
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Priya or Aarav"
              className="mt-1.5 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3.5 py-2.5 text-sm text-[#17241E] focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#17241E]">Primary fitness goal</label>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FITNESS_GOALS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setGoal(item.id)}
                  className={`flex items-start justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                    goal === item.id
                      ? 'border-[#1B4332] bg-[#EFF8F1]'
                      : 'border-[#DCE7DF] hover:border-[#74C69D]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#17241E]">{item.label}</div>
                    <div className="text-xs text-[#52665E]">{item.short}</div>
                  </div>
                  {goal === item.id && <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4332]" />}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-[#17241E]">Experience level</label>
              <div className="mt-1.5 flex flex-col gap-1.5">
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setLevel(lvl.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-sm transition ${
                      level === lvl.id
                        ? 'border-[#1B4332] bg-[#1B4332] font-semibold text-white'
                        : 'border-[#DCE7DF] text-[#17241E] hover:bg-[#EFF8F1]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#17241E]">Time available per day</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {WORKOUT_DURATIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinutes(m)}
                      className={`tabular-nums rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        Number(minutes) === m
                          ? 'border-[#1B4332] bg-[#1B4332] text-white'
                          : 'border-[#DCE7DF] text-[#17241E] hover:bg-[#EFF8F1]'
                      }`}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#17241E]">Preferred language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label} ({l.native})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#17241E]">
              Movement preferences or limitations <span className="font-normal text-[#52665E]">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={300}
              value={limitations}
              onChange={(e) => setLimitations(e.target.value)}
              placeholder="e.g., Prefer low-impact, apartment-friendly, knee-friendly options"
              className="mt-1.5 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3.5 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#52665E]">
              <IconShield className="h-3.5 w-3.5 shrink-0 text-[#2D6A4F]" />
              Please avoid entering sensitive medical diagnoses; share only general comfort preferences.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onSkip}
              className="rounded-xl border border-[#DCE7DF] px-4 py-2.5 text-sm font-semibold text-[#52665E] hover:bg-[#F6F9F6]"
            >
              Skip for now
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#16392A] disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save & Start FitSaathi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
