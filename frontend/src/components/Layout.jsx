import React from 'react';
import {
  IconChart,
  IconCheckCircle,
  IconDumbbell,
  IconHeartbeat,
  IconHome,
  IconLeaf,
  IconMic,
  IconSpark,
  IconUser,
} from './Icons.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', Icon: IconHome },
  { id: 'coach', label: 'AI Coach', shortLabel: 'Coach', Icon: IconSpark },
  { id: 'workouts', label: 'Workouts', shortLabel: 'Workout', Icon: IconDumbbell },
  { id: 'habits', label: 'Daily Habits', shortLabel: 'Habits', Icon: IconCheckCircle },
  { id: 'progress', label: 'Progress', shortLabel: 'Progress', Icon: IconChart },
  { id: 'nutrition', label: 'Nutrition', shortLabel: 'Food', Icon: IconLeaf },
  { id: 'profile', label: 'Profile & Setup', shortLabel: 'Profile', Icon: IconUser },
];

const MOBILE_NAV = NAV_ITEMS.slice(0, 5);

export default function Layout({
  activeTab,
  onSelectTab,
  health,
  profile,
  session,
  onOpenAuth,
  onSignOut,
  children,
}) {
  const sarvamLive = Boolean(health?.integrations?.sarvam_ai?.configured);
  const supabaseLive = Boolean(session?.access_token);
  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-[#F6F9F6] text-[#17241E]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#DCE7DF] bg-white lg:flex">
        <div className="flex items-center gap-3 px-6 py-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1B4332] text-[#74C69D] shadow-sm">
            <IconHeartbeat className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-[#1B4332]">FitSaathi AI</div>
            <div className="text-[11px] font-medium text-[#52665E]">Hit the Gym · Sarvam</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-[#1B4332] text-white shadow-sm'
                    : 'text-[#42564E] hover:bg-[#EFF8F1] hover:text-[#1B4332]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#74C69D]' : 'text-[#52665E]'}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* System Status Panel */}
        <div className="m-3 space-y-2.5 rounded-2xl border border-[#DCE7DF] bg-[#F6F9F6] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[#52665E]">Sarvam AI</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                sarvamLive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${sarvamLive ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {sarvamLive ? 'Live' : 'Demo'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[#52665E]">Storage</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                supabaseLive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {supabaseLive ? 'Supabase' : 'Local DB'}
            </span>
          </div>
          <button
            type="button"
            onClick={supabaseLive ? onSignOut : onOpenAuth}
            className="w-full rounded-xl border border-[#DCE7DF] bg-white py-1.5 text-xs font-semibold text-[#1B4332] transition hover:bg-[#EFF8F1]"
          >
            {supabaseLive ? 'Sign out' : 'Cloud sync / Sign in'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#DCE7DF] bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-[#74C69D] lg:hidden">
              <IconHeartbeat className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-[#17241E] sm:text-lg">{activeNav.label}</h1>
              <p className="hidden text-xs text-[#52665E] sm:block">
                {sarvamLive
                  ? 'Powered by Sarvam AI · Saaras voice input · Bulbul voice output'
                  : 'Running with local demo fallbacks — add SARVAM_API_KEY in backend/.env for live AI & voice'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectTab('coach')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF8F1] px-3 py-1.5 text-xs font-semibold text-[#1B4332] transition hover:bg-[#D8F3DC]"
              title="Open AI Voice Coach"
            >
              <IconMic className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Voice Coach</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('nutrition')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DCE7DF] text-[#2D6A4F] lg:hidden"
              title="Nutrition Guide"
              aria-label="Nutrition Guide"
            >
              <IconLeaf className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="flex items-center gap-2 rounded-full border border-[#DCE7DF] bg-white py-1 pl-1 pr-2.5 text-xs font-semibold text-[#17241E] transition hover:border-[#74C69D]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B4332] text-[11px] font-bold text-white">
                {(profile?.display_name || 'F').charAt(0).toUpperCase()}
              </span>
              <span className="hidden max-w-[100px] truncate sm:inline">
                {profile?.display_name || 'Profile'}
              </span>
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10">
          {!sarvamLive && health && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900">
              <span>
                <strong>Demo Fallback Mode:</strong> Core UI, SQLite persistence, starter workouts, and coach chat work now.
                Add <code className="rounded bg-white/80 px-1 py-0.5">SARVAM_API_KEY</code> in{' '}
                <code className="rounded bg-white/80 px-1 py-0.5">backend/.env</code> to activate live Sarvam AI, Saaras &amp; Bulbul.
              </span>
              <button
                type="button"
                onClick={() => onSelectTab('profile')}
                className="font-semibold underline hover:text-amber-950"
              >
                View setup
              </button>
            </div>
          )}
          <div className="animate-fade-up">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#DCE7DF] bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden"
      >
        {MOBILE_NAV.map(({ id, shortLabel, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${
                active ? 'bg-[#EFF8F1] text-[#1B4332]' : 'text-[#52665E]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
