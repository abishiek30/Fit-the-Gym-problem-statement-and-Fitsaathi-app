import React, { useState } from 'react';
import { api } from '../lib/api.js';
import { MEAL_TEMPLATES, NUTRITION_STARTERS } from '../lib/constants.js';
import AudioPlayerButton from '../components/AudioPlayerButton.jsx';
import DisclaimerBanner from '../components/DisclaimerBanner.jsx';
import { IconLeaf, IconLoader, IconSend, IconSpark } from '../components/Icons.jsx';

const DIET_FILTERS = ['All', 'Vegetarian', 'Eggetarian', 'Non-Vegetarian', 'Vegan'];

export default function NutritionPage({ profile, health }) {
  const [dietFilter, setDietFilter] = useState('All');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const sarvamConfigured = Boolean(health?.integrations?.sarvam_ai?.configured);
  const filteredMeals =
    dietFilter === 'All'
      ? MEAL_TEMPLATES
      : MEAL_TEMPLATES.filter((m) => m.diet === dietFilter);

  const askNutrition = async (promptText) => {
    const cleaned = (promptText || '').trim();
    if (!cleaned || loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await api.coachChat({
        message: cleaned,
        mode: 'nutrition',
        language_code: profile?.preferred_language || 'en-IN',
      });
      setAnswer({ question: cleaned, ...res });
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Could not fetch nutrition guidance.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro & Quick Ask */}
      <section className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EFF8F1] text-[#2D6A4F]">
            <IconLeaf className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold text-[#17241E]">Balanced Nutrition Assistant</h2>
            <p className="mt-1 text-sm text-[#52665E]">
              Practical, everyday balanced-meal ideas to complement your movement and hydration habits.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askNutrition(question);
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            maxLength={500}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask for a balanced Indian breakfast, post-workout snack, or hydration idea…"
            className="flex-1 rounded-xl border border-[#DCE7DF] bg-[#F6F9F6] px-3.5 py-2.5 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#16392A] disabled:opacity-50"
          >
            {loading ? <IconLoader className="h-4 w-4" /> : <IconSend className="h-4 w-4" />}
            <span>Ask Guide</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {NUTRITION_STARTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => askNutrition(s)}
              className="rounded-full border border-[#DCE7DF] bg-[#FAFCFA] px-3 py-1 text-xs font-medium text-[#1B4332] transition hover:border-[#52B788] hover:bg-[#EFF8F1]"
            >
              {s}
            </button>
          ))}
        </div>

        {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

        {answer && (
          <div className="mt-4 rounded-2xl border border-[#B7E4C7] bg-[#EFF8F1]/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4332]">
                <IconSpark className="h-3.5 w-3.5" />
                <span>{answer.question}</span>
              </div>
              <AudioPlayerButton
                text={answer.reply}
                languageCode={answer.language_code || profile?.preferred_language || 'en-IN'}
                speaker={profile?.preferred_voice || 'shubh'}
                sarvamConfigured={sarvamConfigured}
                label="Listen"
              />
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#17241E]">
              {answer.reply}
            </p>
            {answer.notice && <p className="mt-2 text-[11px] text-[#52665E]">{answer.notice}</p>}
          </div>
        )}
      </section>

      {/* Meal Idea Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#17241E]">Simple Balanced Meal Ideas</h3>
          <div className="flex flex-wrap gap-1.5">
            {DIET_FILTERS.map((diet) => (
              <button
                key={diet}
                type="button"
                onClick={() => setDietFilter(diet)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  dietFilter === diet
                    ? 'border-[#1B4332] bg-[#1B4332] text-white'
                    : 'border-[#DCE7DF] bg-white text-[#52665E] hover:bg-[#EFF8F1]'
                }`}
              >
                {diet}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredMeals.map((meal) => (
            <div key={meal.id} className="flex flex-col rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#EFF8F1] px-2.5 py-0.5 text-[11px] font-bold text-[#1B4332]">
                  {meal.slot}
                </span>
                <span className="text-[11px] font-semibold text-[#52665E]">{meal.diet}</span>
              </div>
              <h4 className="mt-3 text-base font-bold text-[#17241E]">{meal.title}</h4>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-[#52665E]">{meal.summary}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {meal.balance.map((tag) => (
                  <span key={tag} className="rounded-lg bg-[#F6F9F6] px-2 py-1 text-[11px] font-medium text-[#42564E]">
                    {tag}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => askNutrition(`Share a simple recipe idea and balanced portion tips for: ${meal.title}`)}
                className="mt-4 rounded-xl border border-[#DCE7DF] py-2 text-xs font-semibold text-[#1B4332] transition hover:bg-[#EFF8F1]"
              >
                Ask AI for variation
              </button>
            </div>
          ))}
        </div>
      </section>

      <DisclaimerBanner
        text="General healthy-eating information only — not a clinical nutrition prescription or treatment plan. Speak with a qualified doctor or registered dietitian for medical dietary needs, conditions, or allergies."
      />
    </div>
  );
}
