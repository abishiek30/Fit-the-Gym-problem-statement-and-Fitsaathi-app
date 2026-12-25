import React from 'react';
import { HABIT_TYPE_META } from '../lib/constants.js';
import DisclaimerBanner from '../components/DisclaimerBanner.jsx';
import { HabitIcon, IconCheckCircle, IconClock, IconFlame, IconSpark } from '../components/Icons.jsx';

export default function ProgressPage({ progress, range, onChangeRange }) {
  const daily = progress?.daily || [];
  const perHabit = progress?.per_habit || [];
  const maxMinutes = Math.max(30, ...daily.map((d) => d.workout_minutes || 0));

  const insight = (() => {
    const rate = progress?.completion_rate ?? 0;
    if (rate >= 80) {
      return 'Strong consistency! Keep honoring rest days and listening to your body so your routine stays sustainable.';
    }
    if (rate >= 50) {
      return 'Solid momentum. Picking one anchor habit — like a 10-minute walk or glass of water right after waking — can lift your week even further.';
    }
    return 'Every reset starts small. Aim to complete just two easy habits today rather than trying to be perfect all at once.';
  })();

  return (
    <div className="space-y-6">
      {/* Header & Range Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-extrabold text-[#17241E]">Progress &amp; Consistency</h2>
          <p className="text-xs text-[#52665E]">
            {progress?.start_date} to {progress?.end_date} · Stored via{' '}
            {progress?.persistence === 'supabase' ? 'Supabase' : 'Local SQLite'}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#F6F9F6] p-1">
          {[
            { id: '7d', label: '7 Days' },
            { id: '14d', label: '14 Days' },
            { id: '30d', label: '30 Days' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeRange(opt.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                range === opt.id ? 'bg-[#1B4332] text-white shadow-xs' : 'text-[#52665E] hover:text-[#17241E]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <MetricCard
          title="Completion Rate"
          value={`${progress?.completion_rate ?? 0}%`}
          sub={`${progress?.completed_count ?? 0} of ${progress?.possible_count ?? 0} checks`}
          icon={<IconCheckCircle className="h-5 w-5 text-[#2D6A4F]" />}
          bg="bg-[#EFF8F1]"
        />
        <MetricCard
          title="Workout Minutes"
          value={`${progress?.workout_minutes ?? 0} min`}
          sub={`Active days: ${progress?.active_days ?? 0}/${progress?.range_days ?? 7}`}
          icon={<IconClock className="h-5 w-5 text-teal-700" />}
          bg="bg-teal-50"
        />
        <MetricCard
          title="Current Streak"
          value={`${progress?.current_streak ?? 0} days`}
          sub="Consecutive active days"
          icon={<IconFlame className="h-5 w-5 text-amber-600" />}
          bg="bg-amber-50"
        />
        <MetricCard
          title="Best Streak"
          value={`${progress?.best_streak ?? 0} days`}
          sub={`Within ${range}`}
          icon={<IconSpark className="h-5 w-5 text-emerald-700" />}
          bg="bg-emerald-50"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Completion Chart */}
        <div className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
          <h3 className="text-base font-bold text-[#17241E]">Daily Habit Completion (%)</h3>
          <p className="text-xs text-[#52665E]">Hover or tap bars to review daily totals.</p>
          <div className="mt-5 flex h-48 items-end gap-1.5 overflow-x-auto pb-1">
            {daily.map((d) => {
              const height = Math.max(6, d.completion_rate);
              return (
                <div
                  key={d.date}
                  className="flex min-w-[26px] flex-1 flex-col items-center gap-1.5"
                  title={`${d.date}: ${d.completed}/${d.total} habits (${d.completion_rate}%)`}
                >
                  <div className="flex h-36 w-full items-end overflow-hidden rounded-lg bg-[#EFF8F1]">
                    <div
                      className="w-full rounded-lg bg-[#2D6A4F] transition-all duration-500 hover:bg-[#1B4332]"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="truncate text-[10px] font-semibold text-[#52665E]">
                    {daily.length > 10 ? d.date.slice(8) : d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Workout Minutes Chart */}
        <div className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
          <h3 className="text-base font-bold text-[#17241E]">Workout Minutes Logged</h3>
          <p className="text-xs text-[#52665E]">Minutes recorded from completed workout habits or plans.</p>
          <div className="mt-5 flex h-48 items-end gap-1.5 overflow-x-auto pb-1">
            {daily.map((d) => {
              const pct = d.workout_minutes ? Math.max(10, Math.round((d.workout_minutes / maxMinutes) * 100)) : 4;
              return (
                <div
                  key={d.date}
                  className="flex min-w-[26px] flex-1 flex-col items-center gap-1.5"
                  title={`${d.date}: ${d.workout_minutes} min`}
                >
                  <div className="flex h-36 w-full items-end overflow-hidden rounded-lg bg-teal-50">
                    <div
                      className={`w-full rounded-lg transition-all duration-500 ${
                        d.workout_minutes > 0 ? 'bg-teal-600' : 'bg-teal-200/50'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="truncate text-[10px] font-semibold text-[#52665E]">
                    {daily.length > 10 ? d.date.slice(8) : d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Per-Habit Breakdown */}
      <div className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
        <h3 className="text-base font-bold text-[#17241E]">Habit Breakdown</h3>
        <div className="mt-4 space-y-3.5">
          {perHabit.map((h) => {
            const meta = HABIT_TYPE_META[h.habit_type] || HABIT_TYPE_META.custom;
            return (
              <div key={h.id} className="flex items-center gap-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.bg} ${meta.text}`}>
                  <HabitIcon type={h.habit_type} className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="truncate text-[#17241E]">{h.title}</span>
                    <span className="tabular-nums shrink-0 text-[#52665E]">
                      {h.completed_days}/{h.total_days} days ({h.completion_rate}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E6EFE9]">
                    <div
                      className="h-full rounded-full bg-[#2D6A4F] transition-all duration-500"
                      style={{ width: `${h.completion_rate}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Insight Card */}
      <div className="rounded-3xl border border-[#B7E4C7] bg-[#EFF8F1] p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#74C69D]">
            <IconSpark className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1B4332]">Practical Reflection</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#2D4B3E]">{insight}</p>
          </div>
        </div>
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}

function MetricCard({ title, value, sub, icon, bg }) {
  return (
    <div className="rounded-2xl border border-[#DCE7DF] bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-[#52665E]">{title}</div>
          <div className="tabular-nums mt-1 text-2xl font-extrabold text-[#17241E]">{value}</div>
          <div className="mt-0.5 text-[11px] text-[#6B8077]">{sub}</div>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${bg}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
