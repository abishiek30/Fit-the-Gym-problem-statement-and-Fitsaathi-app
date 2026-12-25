import React, { useState } from 'react';
import { HABIT_TYPE_META, lastNDates } from '../lib/constants.js';
import DisclaimerBanner from '../components/DisclaimerBanner.jsx';
import { HabitIcon, IconCheck, IconMinus, IconPlus, IconTrash } from '../components/Icons.jsx';

export default function HabitsPage({
  selectedDate,
  onSelectDate,
  habits,
  onUpdateHabitLog,
  onCreateHabit,
  onDeleteHabit,
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [habitType, setHabitType] = useState('custom');
  const [targetValue, setTargetValue] = useState(1);
  const [unit, setUnit] = useState('session');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const dateStrip = lastNDates(7);
  const completedCount = habits.filter((h) => h.completed).length;

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim()) {
      setFormError('Please enter a habit name.');
      return;
    }
    setCreating(true);
    try {
      await onCreateHabit({
        title: title.trim(),
        habit_type: habitType,
        target_value: Number(targetValue),
        unit: unit.trim() || 'times',
      });
      setTitle('');
      setHabitType('custom');
      setTargetValue(1);
      setUnit('session');
      setShowAdd(false);
    } catch (err) {
      setFormError(err.message || 'Could not create habit.');
    } finally {
      setCreating(false);
    }
  };

  const adjustQuantity = (habit, delta) => {
    const nextQty = Math.max(0, Math.round((habit.quantity + delta) * 10) / 10);
    const completed = nextQty >= habit.target_value;
    onUpdateHabitLog({
      habit_id: habit.id,
      log_date: selectedDate,
      completed,
      quantity: nextQty,
      notes: habit.notes || '',
    });
  };

  return (
    <div className="space-y-6">
      {/* Date Strip & Summary */}
      <section className="rounded-3xl border border-[#DCE7DF] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#17241E]">Daily Habit Tracker</h2>
            <p className="text-xs text-[#52665E]">
              {completedCount} of {habits.length} habits completed for {selectedDate}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#16392A]"
          >
            <IconPlus className="h-4 w-4" />
            <span>{showAdd ? 'Close Form' : 'Add Habit'}</span>
          </button>
        </div>

        {/* 7-Day Selector */}
        <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
          {dateStrip.map((d) => {
            const active = d.iso === selectedDate;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => onSelectDate(d.iso)}
                className={`flex flex-col items-center rounded-2xl border py-2.5 text-center transition ${
                  active
                    ? 'border-[#1B4332] bg-[#1B4332] text-white shadow-xs'
                    : 'border-[#DCE7DF] bg-[#F8FAF8] text-[#17241E] hover:border-[#74C69D]'
                }`}
              >
                <span className={`text-[10px] font-semibold uppercase ${active ? 'text-[#B7E4C7]' : 'text-[#52665E]'}`}>
                  {d.weekday}
                </span>
                <span className="tabular-nums mt-0.5 text-sm font-extrabold">{d.dayNum}</span>
                {d.isToday && (
                  <span className={`mt-1 h-1.5 w-1.5 rounded-full ${active ? 'bg-[#74C69D]' : 'bg-[#2D6A4F]'}`} />
                )}
              </button>
            );
          })}
        </div>

        {/* Add Custom Habit Form */}
        {showAdd && (
          <form onSubmit={handleAdd} className="mt-5 rounded-2xl border border-[#B7E4C7] bg-[#EFF8F1]/60 p-4">
            <h3 className="text-sm font-bold text-[#1B4332]">Create a custom healthy habit</h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Evening Stretch"
                className="rounded-xl border border-[#DCE7DF] bg-white px-3 py-2 text-sm focus:border-[#2D6A4F] focus:outline-none sm:col-span-2"
              />
              <select
                value={habitType}
                onChange={(e) => setHabitType(e.target.value)}
                className="rounded-xl border border-[#DCE7DF] bg-white px-3 py-2 text-sm focus:border-[#2D6A4F] focus:outline-none"
              >
                {Object.entries(HABIT_TYPE_META).map(([key, meta]) => (
                  <option key={key} value={key}>{meta.label}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  max={50000}
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="tabular-nums w-20 rounded-xl border border-[#DCE7DF] bg-white px-2.5 py-2 text-sm focus:border-[#2D6A4F] focus:outline-none"
                  aria-label="Target value"
                />
                <input
                  type="text"
                  maxLength={24}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="unit"
                  className="min-w-0 flex-1 rounded-xl border border-[#DCE7DF] bg-white px-2.5 py-2 text-sm focus:border-[#2D6A4F] focus:outline-none"
                  aria-label="Unit"
                />
              </div>
            </div>
            {formError && <p className="mt-2 text-xs text-red-600">{formError}</p>}
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-bold text-white hover:bg-[#16392A] disabled:opacity-60"
              >
                {creating ? 'Saving…' : 'Save Habit'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Habit Cards */}
      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {habits.map((habit) => {
          const meta = HABIT_TYPE_META[habit.habit_type] || HABIT_TYPE_META.custom;
          const pct = Math.min(100, Math.round((habit.quantity / habit.target_value) * 100));
          const step = meta.step || 1;
          return (
            <div
              key={habit.id}
              className={`rounded-3xl border p-5 shadow-xs transition ${
                habit.completed ? 'border-[#52B788] bg-[#EFF8F1]/60' : 'border-[#DCE7DF] bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${meta.bg} ${meta.text}`}>
                    <HabitIcon type={habit.habit_type} className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[#17241E]">{habit.title}</h3>
                    <p className="tabular-nums text-xs font-medium text-[#52665E]">
                      Goal: {habit.target_value} {habit.unit} · Logged: {habit.quantity} {habit.unit}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateHabitLog({
                        habit_id: habit.id,
                        log_date: selectedDate,
                        completed: !habit.completed,
                        quantity: !habit.completed ? habit.target_value : 0,
                        notes: habit.notes || '',
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                      habit.completed
                        ? 'bg-[#1B4332] text-white hover:bg-[#16392A]'
                        : 'border border-[#DCE7DF] bg-white text-[#1B4332] hover:bg-[#EFF8F1]'
                    }`}
                  >
                    <IconCheck className="h-3.5 w-3.5" />
                    <span>{habit.completed ? 'Undo' : 'Mark Done'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHabit(habit.id)}
                    className="rounded-xl p-2 text-[#6B8077] hover:bg-red-50 hover:text-red-600"
                    title="Delete habit"
                    aria-label={`Delete ${habit.title}`}
                  >
                    <IconTrash className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#E6EFE9]">
                <div
                  className="h-full rounded-full bg-[#2D6A4F] transition-all duration-300"
                  style={{ width: `${habit.completed ? 100 : pct}%` }}
                />
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="tabular-nums text-xs font-semibold text-[#2D6A4F]">
                  {habit.completed ? '100% Complete' : `${pct}% of target`}
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustQuantity(habit, -step)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE7DF] bg-white text-[#17241E] hover:bg-[#F6F9F6]"
                    aria-label={`Decrease ${habit.title}`}
                  >
                    <IconMinus className="h-3.5 w-3.5" />
                  </button>
                  <span className="tabular-nums min-w-[60px] text-center text-xs font-bold text-[#17241E]">
                    {habit.quantity} {habit.unit}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(habit, step)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE7DF] bg-white text-[#17241E] hover:bg-[#EFF8F1]"
                    aria-label={`Increase ${habit.title}`}
                  >
                    <IconPlus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      <DisclaimerBanner compact />
    </div>
  );
}
