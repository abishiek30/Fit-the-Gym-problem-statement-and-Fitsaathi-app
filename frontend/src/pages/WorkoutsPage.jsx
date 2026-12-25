import React, { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import {
  EQUIPMENT_OPTIONS,
  EXPERIENCE_LEVELS,
  FITNESS_GOALS,
  WORKOUT_DURATIONS,
  WORKOUT_FOCUS_OPTIONS,
} from '../lib/constants.js';
import AudioPlayerButton from '../components/AudioPlayerButton.jsx';
import DisclaimerBanner from '../components/DisclaimerBanner.jsx';
import { IconCheck, IconClock, IconDumbbell, IconLoader, IconSpark } from '../components/Icons.jsx';

export default function WorkoutsPage({
  profile,
  health,
  workouts,
  onWorkoutCreated,
  onCompleteWorkout,
}) {
  const [goal, setGoal] = useState(profile?.fitness_goal || 'general_fitness');
  const [level, setLevel] = useState(profile?.experience_level || 'beginner');
  const [duration, setDuration] = useState(profile?.available_minutes || 30);
  const [focus, setFocus] = useState('full_body');
  const [equipment, setEquipment] = useState('bodyweight');
  const [planType, setPlanType] = useState('single');
  const [limitations, setLimitations] = useState(profile?.limitations || '');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedId, setSelectedId] = useState(workouts?.[0]?.id || null);

  const sarvamConfigured = Boolean(health?.integrations?.sarvam_ai?.configured);

  useEffect(() => {
    if (!selectedId && workouts?.length) {
      setSelectedId(workouts[0].id);
    }
  }, [workouts, selectedId]);

  const activePlan = workouts.find((w) => w.id === selectedId) || workouts[0] || null;

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setGenerating(true);
    try {
      const res = await api.generateWorkout({
        goal,
        experience_level: level,
        duration_minutes: Number(duration),
        focus,
        equipment,
        plan_type: planType,
        limitations: limitations.trim(),
        language_code: profile?.preferred_language || 'en-IN',
      });
      if (res.notice) setNotice(res.notice);
      onWorkoutCreated?.(res.workout);
      setSelectedId(res.workout.id);
    } catch (err) {
      setError(err.message || 'Could not generate workout plan.');
    } finally {
      setGenerating(false);
    }
  };

  const buildSpokenSummary = (plan) => {
    if (!plan) return '';
    const exNames = (plan.exercises || [])
      .map((e, i) => `${i + 1}. ${e.name}, ${e.sets} of ${e.reps}.`)
      .join(' ');
    return `${plan.title}. ${plan.notes || ''} Main exercises: ${exNames} ${plan.safety_note || ''}`;
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Generator Form */}
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6 lg:col-span-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF8F1] text-[#1B4332]">
              <IconSpark className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#17241E]">Generate Workout Plan</h2>
              <p className="text-xs text-[#52665E]">Tailored to your level &amp; time.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F6F9F6] p-1">
            {[
              { id: 'single', label: 'Single Session' },
              { id: 'weekly', label: 'Weekly Plan' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPlanType(t.id)}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  planType === t.id ? 'bg-[#1B4332] text-white shadow-xs' : 'text-[#52665E] hover:text-[#17241E]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#17241E]">Goal</label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            >
              {FITNESS_GOALS.map((g) => (
                <option key={g.id} value={g.id}>{g.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Experience</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              >
                {EXPERIENCE_LEVELS.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="tabular-nums mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              >
                {WORKOUT_DURATIONS.map((m) => (
                  <option key={m} value={m}>{m} minutes</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#17241E]">Focus area</label>
            <select
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            >
              {WORKOUT_FOCUS_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>{f.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#17241E]">Equipment</label>
            <select
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            >
              {EQUIPMENT_OPTIONS.map((eq) => (
                <option key={eq.id} value={eq.id}>{eq.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#17241E]">
              Preferences / limitations <span className="font-normal text-[#52665E]">(optional)</span>
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={limitations}
              onChange={(e) => setLimitations(e.target.value)}
              placeholder="e.g., low-impact, no jumping, apartment-friendly"
              className="mt-1 w-full resize-none rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#16392A] disabled:opacity-60"
          >
            {generating ? <IconLoader className="h-4 w-4" /> : <IconSpark className="h-4 w-4" />}
            <span>{generating ? 'Building plan…' : `Generate ${planType === 'weekly' ? 'Weekly' : 'Starter'} Plan`}</span>
          </button>

          {workouts.length > 0 && (
            <div className="border-t border-[#EDF3EF] pt-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#52665E]">
                Saved Plans ({workouts.length})
              </div>
              <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {workouts.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedId(w.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      activePlan?.id === w.id
                        ? 'border-[#1B4332] bg-[#EFF8F1] font-semibold text-[#1B4332]'
                        : 'border-[#DCE7DF] text-[#42564E] hover:bg-[#F8FAF8]'
                    }`}
                  >
                    <span className="truncate">{w.title}</span>
                    {w.completed_at ? (
                      <IconCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    ) : (
                      <span className="shrink-0 tabular-nums text-[10px] text-[#6B8077]">{w.duration_minutes}m</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Active Plan Details */}
        <div className="space-y-4 lg:col-span-8">
          {notice && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              {notice}
            </div>
          )}

          {!activePlan ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-3xl border border-dashed border-[#B7E4C7] bg-white p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF8F1] text-[#2D6A4F]">
                <IconDumbbell className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-[#17241E]">Build your first workout routine</h3>
              <p className="mt-1 max-w-md text-sm text-[#52665E]">
                Choose your goal, experience level, time, and equipment on the left to generate a practical single session or 7-day starter schedule.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDF3EF] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        activePlan.source === 'sarvam'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {activePlan.source === 'sarvam' ? 'Generated by Sarvam AI' : 'Starter Template'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF8F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332]">
                      <IconClock className="h-3 w-3" /> {activePlan.duration_minutes} min
                    </span>
                    <span className="rounded-full bg-[#F6F9F6] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#52665E]">
                      {activePlan.experience_level}
                    </span>
                  </div>
                  <h2 className="mt-2 text-xl font-extrabold text-[#17241E]">{activePlan.title}</h2>
                  {activePlan.notes && (
                    <p className="mt-1 text-sm text-[#52665E]">{activePlan.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <AudioPlayerButton
                    text={buildSpokenSummary(activePlan)}
                    languageCode={profile?.preferred_language || 'en-IN'}
                    speaker={profile?.preferred_voice || 'shubh'}
                    sarvamConfigured={sarvamConfigured}
                    label="Read aloud"
                  />
                  {activePlan.completed_at ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-3.5 py-2 text-xs font-bold text-emerald-800">
                      <IconCheck className="h-4 w-4" /> Completed
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onCompleteWorkout(activePlan.id)}
                      className="rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#16392A]"
                    >
                      Mark Complete (+{activePlan.duration_minutes} min)
                    </button>
                  )}
                </div>
              </div>

              {/* Weekly Schedule Grid */}
              {activePlan.weekly_schedule?.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold text-[#17241E]">Weekly Starter Schedule</h3>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                    {activePlan.weekly_schedule.map((d, idx) => (
                      <div key={idx} className="rounded-2xl border border-[#DCE7DF] bg-[#F6F9F6] p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase text-[#1B4332]">{d.day}</span>
                          <span className="tabular-nums rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#52665E]">
                            {d.duration_minutes} min
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-bold text-[#17241E]">{d.focus}</div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#52665E]">{d.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Warm-up */}
              {activePlan.warmup?.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold text-[#17241E]">Warm-up</h3>
                  <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activePlan.warmup.map((step, idx) => (
                      <li key={idx} className="rounded-xl bg-[#EFF8F1] px-3 py-2 text-xs font-medium text-[#1B4332]">
                        {idx + 1}. {step}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Main Exercises */}
              <div className="mt-5">
                <h3 className="text-sm font-bold text-[#17241E]">Main Exercises</h3>
                <div className="mt-2.5 space-y-2.5">
                  {(activePlan.exercises || []).map((ex, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-[#DCE7DF] bg-white p-3.5 transition hover:border-[#74C69D]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="tabular-nums flex h-7 w-7 items-center justify-center rounded-lg bg-[#1B4332] text-xs font-bold text-white">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-bold text-[#17241E]">{ex.name}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                          <span className="tabular-nums rounded-full bg-[#EFF8F1] px-2.5 py-0.5 text-[#1B4332]">
                            {ex.sets}
                          </span>
                          <span className="tabular-nums rounded-full bg-[#F6F9F6] px-2.5 py-0.5 text-[#17241E]">
                            {ex.reps}
                          </span>
                          <span className="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">
                            Rest {ex.rest}
                          </span>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-[#42564E]">
                        <strong className="text-[#1B4332]">Form cue:</strong> {ex.cue}
                      </p>
                      <p className="mt-0.5 text-xs text-[#52665E]">
                        <strong>Easier option:</strong> {ex.modification}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cool-down */}
              {activePlan.cooldown?.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold text-[#17241E]">Cool-down</h3>
                  <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activePlan.cooldown.map((step, idx) => (
                      <li key={idx} className="rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-xs text-[#42564E]">
                        • {step}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-5">
                <DisclaimerBanner compact text={activePlan.safety_note} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
