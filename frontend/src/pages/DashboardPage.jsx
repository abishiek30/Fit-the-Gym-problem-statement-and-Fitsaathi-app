import React, { useState } from 'react';
import { formatGoalLabel, formatLevelLabel, HABIT_TYPE_META } from '../lib/constants.js';
import DisclaimerBanner from '../components/DisclaimerBanner.jsx';
import {
  HabitIcon,
  IconArrowRight,
  IconCheck,
  IconClock,
  IconDumbbell,
  IconFlame,
  IconMic,
  IconSpark,
} from '../components/Icons.jsx';

export default function DashboardPage({
  profile,
  habits,
  progress,
  workouts,
  onToggleHabit,
  onSelectTab,
  onQuickCoachPrompt,
  onCompleteWorkout,
  onOpenOnboarding,
}) {
  const [quickText, setQuickText] = useState('');
  const completedToday = habits.filter((h) => h.completed).length;
  const totalToday = habits.length || 1;
  const todayPct = Math.round((completedToday / totalToday) * 100);
  const latestWorkout = workouts?.[0] || null;
  const hydrationHabit = habits.find((h) => h.habit_type === 'hydration');
  const dailyBars = progress?.daily || [];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (profile?.display_name || 'Fitness Explorer').split(' ')[0];

  const handleQuickSubmit = (e) => {
    e.preventDefault();
    const cleaned = quickText.trim();
    if (!cleaned) {
      onSelectTab('coach');
      return;
    }
    onQuickCoachPrompt(cleaned);
    setQuickText('');
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1B4332] via-[#1F4E3B] to-[#2D6A4F] p-6 text-white shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#74C69D]/15 blur-2xl" />
        <div className="pointer-events-none absolute bottom-0 right-16 h-24 w-24 rounded-full bg-[#D8F3DC]/10 blur-xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-[#D8F3DC]">
              <IconSpark className="h-3.5 w-3.5" />
              <span>
                {formatGoalLabel(profile?.fitness_goal)} · {formatLevelLabel(profile?.experience_level)} ·{' '}
                {profile?.available_minutes || 30} min/day
              </span>
            </div>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {greeting}, {firstName}!
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#D8F3DC]/90 sm:text-base">
              Small, steady actions build lasting momentum. Check off today&apos;s habits, ask your AI coach, or speak in your own language.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onSelectTab('workouts')}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#1B4332] shadow-sm transition hover:bg-[#EFF8F1]"
              >
                <IconDumbbell className="h-4 w-4" />
                <span>Plan Today&apos;s Workout</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('coach')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <IconMic className="h-4 w-4" />
                <span>Talk to AI Coach</span>
              </button>
              {!profile?.onboarding_completed && (
                <button
                  type="button"
                  onClick={onOpenOnboarding}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#74C69D]/50 px-3.5 py-2.5 text-xs font-semibold text-[#D8F3DC] transition hover:bg-white/10"
                >
                  <span>Personalize setup</span>
                  <IconArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Today Completion Ring Summary */}
          <div className="flex shrink-0 items-center gap-4 rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
            <div className="relative h-20 w-20">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="8" />
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  fill="none"
                  stroke="#74C69D"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 32}`}
                  strokeDashoffset={`${2 * Math.PI * 32 * (1 - todayPct / 100)}`}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="tabular-nums text-lg font-extrabold">{todayPct}%</span>
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-[#D8F3DC]">Today&apos;s Habits</div>
              <div className="tabular-nums text-xl font-bold">
                {completedToday} / {habits.length}
              </div>
              <div className="text-xs text-[#D8F3DC]/80">
                {todayPct === 100 ? 'All done for today!' : 'Keep going steady'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label="Active Streak"
          value={`${progress?.current_streak ?? 0} days`}
          sub={`Best: ${progress?.best_streak ?? 0} days`}
          icon={<IconFlame className="h-5 w-5 text-amber-600" />}
          accent="bg-amber-50"
        />
        <KpiCard
          label="Weekly Consistency"
          value={`${progress?.completion_rate ?? 0}%`}
          sub={`${progress?.completed_count ?? 0}/${progress?.possible_count ?? 0} logs`}
          icon={<IconSpark className="h-5 w-5 text-[#2D6A4F]" />}
          accent="bg-[#EFF8F1]"
        />
        <KpiCard
          label="Workout Minutes"
          value={`${progress?.workout_minutes ?? 0} min`}
          sub="Last 7 days"
          icon={<IconClock className="h-5 w-5 text-teal-700" />}
          accent="bg-teal-50"
        />
        <KpiCard
          label="Hydration Today"
          value={
            hydrationHabit
              ? `${hydrationHabit.quantity}/${hydrationHabit.target_value}`
              : `${completedToday}/${habits.length}`
          }
          sub={hydrationHabit ? hydrationHabit.unit : 'habits done'}
          icon={<HabitIcon type="hydration" className="h-5 w-5 text-sky-600" />}
          accent="bg-sky-50"
        />
      </section>

      {/* Main Two-Column Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Daily Habits Quick Check */}
        <div className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#17241E]">Today&apos;s Habit Checklist</h3>
              <p className="text-xs text-[#52665E]">Tap any habit to mark it complete or undo.</p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('habits')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D6A4F] hover:underline"
            >
              <span>Manage</span>
              <IconArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {habits.map((habit) => {
              const meta = HABIT_TYPE_META[habit.habit_type] || HABIT_TYPE_META.custom;
              const pct = Math.min(100, Math.round((habit.quantity / habit.target_value) * 100));
              return (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => onToggleHabit(habit)}
                  className={`group flex flex-col gap-2.5 rounded-2xl border p-3.5 text-left transition ${
                    habit.completed
                      ? 'border-[#52B788] bg-[#EFF8F1]'
                      : 'border-[#DCE7DF] bg-white hover:border-[#74C69D] hover:bg-[#F8FAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.bg} ${meta.text}`}>
                        <HabitIcon type={habit.habit_type} className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#17241E]">{habit.title}</div>
                        <div className="tabular-nums text-xs text-[#52665E]">
                          {habit.quantity} / {habit.target_value} {habit.unit}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                        habit.completed
                          ? 'border-[#1B4332] bg-[#1B4332] text-white'
                          : 'border-[#CBD9D0] bg-white text-transparent group-hover:border-[#52B788]'
                      }`}
                    >
                      <IconCheck className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6EFE9]">
                    <div
                      className="h-full rounded-full bg-[#2D6A4F] transition-all duration-300"
                      style={{ width: `${habit.completed ? 100 : pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick AI Coach Ask Bar */}
          <form onSubmit={handleQuickSubmit} className="mt-5 flex items-center gap-2 rounded-2xl border border-[#DCE7DF] bg-[#F6F9F6] p-2">
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Ask FitSaathi Coach anything (e.g., '20-min low impact routine')…"
              className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-sm text-[#17241E] placeholder:text-[#6B8077] focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#16392A]"
            >
              Ask AI
            </button>
          </form>
        </div>

        {/* Right Column: Latest Workout + Weekly Mini Chart */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* Workout Snapshot */}
          <div className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#17241E]">Suggested Workout</h3>
              <button
                type="button"
                onClick={() => onSelectTab('workouts')}
                className="text-xs font-semibold text-[#2D6A4F] hover:underline"
              >
                {latestWorkout ? 'View all' : 'Create plan'}
              </button>
            </div>

            {latestWorkout ? (
              <div className="mt-3 rounded-2xl border border-[#DCE7DF] bg-[#F6F9F6] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#1B4332]">{latestWorkout.title}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-medium text-[#52665E]">
                      <span className="rounded-full bg-white px-2 py-0.5">{latestWorkout.duration_minutes} min</span>
                      <span className="rounded-full bg-white px-2 py-0.5 capitalize">
                        {latestWorkout.experience_level}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 capitalize">
                        {latestWorkout.equipment.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                  {latestWorkout.completed_at && (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      Done
                    </span>
                  )}
                </div>

                <ul className="mt-3 space-y-1 text-xs text-[#42564E]">
                  {(latestWorkout.exercises || []).slice(0, 3).map((ex, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">• {ex.name}</span>
                      <span className="shrink-0 tabular-nums text-[#52665E]">
                        {ex.sets} × {ex.reps}
                      </span>
                    </li>
                  ))}
                  {(latestWorkout.exercises || []).length > 3 && (
                    <li className="text-[11px] text-[#52665E]">
                      + {latestWorkout.exercises.length - 3} more exercises
                    </li>
                  )}
                </ul>

                <div className="mt-4 flex gap-2">
                  {!latestWorkout.completed_at && (
                    <button
                      type="button"
                      onClick={() => onCompleteWorkout(latestWorkout.id)}
                      className="flex-1 rounded-xl bg-[#1B4332] py-2 text-xs font-semibold text-white transition hover:bg-[#16392A]"
                    >
                      Mark Completed
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectTab('workouts')}
                    className="flex-1 rounded-xl border border-[#DCE7DF] bg-white py-2 text-xs font-semibold text-[#1B4332] transition hover:bg-[#EFF8F1]"
                  >
                    Open Routine
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-2xl border border-dashed border-[#B7E4C7] bg-[#EFF8F1]/60 p-5 text-center">
                <IconDumbbell className="mx-auto h-7 w-7 text-[#2D6A4F]" />
                <p className="mt-2 text-sm font-semibold text-[#1B4332]">No workout plan yet</p>
                <p className="mt-1 text-xs text-[#52665E]">
                  Generate a safe starter session or weekly plan matched to your time and equipment.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectTab('workouts')}
                  className="mt-3 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16392A]"
                >
                  Generate Workout Plan
                </button>
              </div>
            )}
          </div>

          {/* 7-day Consistency Mini Chart */}
          <div className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#17241E]">7-Day Consistency</h3>
                <p className="text-xs text-[#52665E]">Daily habit completion percentage</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('progress')}
                className="text-xs font-semibold text-[#2D6A4F] hover:underline"
              >
                Full report
              </button>
            </div>

            <div className="mt-4 flex h-32 items-end justify-between gap-2">
              {dailyBars.map((day) => {
                const height = Math.max(8, day.completion_rate);
                const isToday = day.date === dailyBars[dailyBars.length - 1]?.date;
                return (
                  <div key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="tabular-nums text-[10px] font-semibold text-[#52665E]">
                      {day.completion_rate}%
                    </span>
                    <div className="flex h-20 w-full items-end overflow-hidden rounded-lg bg-[#EFF8F1]">
                      <div
                        className={`w-full rounded-lg transition-all duration-500 ${
                          isToday ? 'bg-[#1B4332]' : 'bg-[#52B788]'
                        }`}
                        style={{ height: `${height}%` }}
                        title={`${day.label}: ${day.completed}/${day.total} habits`}
                      />
                    </div>
                    <span className={`text-[11px] font-semibold ${isToday ? 'text-[#1B4332]' : 'text-[#52665E]'}`}>
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <DisclaimerBanner />
    </div>
  );
}

function KpiCard({ label, value, sub, icon, accent }) {
  return (
    <div className="rounded-2xl border border-[#DCE7DF] bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#52665E]">{label}</div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-[#17241E] sm:text-2xl">{value}</div>
          <div className="mt-0.5 text-[11px] text-[#6B8077]">{sub}</div>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
