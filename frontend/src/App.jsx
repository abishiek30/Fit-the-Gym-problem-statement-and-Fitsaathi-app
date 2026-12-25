import React, { useCallback, useEffect, useState } from 'react';
import { api } from './lib/api.js';
import { todayIso } from './lib/constants.js';
import { loadStoredSession, signOut as supabaseSignOut } from './lib/supabase.js';
import Layout from './components/Layout.jsx';
import OnboardingModal from './components/OnboardingModal.jsx';
import AuthModal from './components/AuthModal.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import CoachPage from './pages/CoachPage.jsx';
import WorkoutsPage from './pages/WorkoutsPage.jsx';
import HabitsPage from './pages/HabitsPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import NutritionPage from './pages/NutritionPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import { IconLoader } from './components/Icons.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [profile, setProfile] = useState(null);
  const [habits, setHabits] = useState([]);
  const [todayHabits, setTodayHabits] = useState([]);
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [progress, setProgress] = useState(null);
  const [progressRange, setProgressRange] = useState('7d');
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState('');
  const [toast, setToast] = useState('');
  const [pendingCoachPrompt, setPendingCoachPrompt] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [session, setSession] = useState(loadStoredSession);

  const showToast = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => setToast((prev) => (prev === message ? '' : prev)), 3200);
  }, []);

  const loadAll = useCallback(async (range = '7d', dateStr = todayIso()) => {
    setBackendError('');
    try {
      const [h, profRes, habRes, progRes, woRes] = await Promise.all([
        api.health(),
        api.getProfile(),
        api.getHabits(dateStr),
        api.getProgressSummary(range),
        api.listWorkouts(),
      ]);
      setHealth(h);
      setProfile(profRes.profile);
      setHabits(habRes.habits || []);
      if (dateStr === todayIso()) {
        setTodayHabits(habRes.habits || []);
      } else {
        const todayRes = await api.getHabits(todayIso());
        setTodayHabits(todayRes.habits || []);
      }
      setProgress(progRes);
      setWorkouts(woRes.workouts || []);
    } catch (err) {
      setBackendError(err.message || 'Unable to connect to FitSaathi backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(progressRange, selectedDate);
  }, [loadAll]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshHabitsAndProgress = useCallback(
    async (dateStr = selectedDate, range = progressRange) => {
      const [habRes, progRes] = await Promise.all([
        api.getHabits(dateStr),
        api.getProgressSummary(range),
      ]);
      setHabits(habRes.habits || []);
      if (dateStr === todayIso()) {
        setTodayHabits(habRes.habits || []);
      } else {
        const todayRes = await api.getHabits(todayIso());
        setTodayHabits(todayRes.habits || []);
      }
      setProgress(progRes);
    },
    [selectedDate, progressRange]
  );

  const handleSelectDate = async (dateStr) => {
    setSelectedDate(dateStr);
    try {
      const habRes = await api.getHabits(dateStr);
      setHabits(habRes.habits || []);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleChangeRange = async (nextRange) => {
    setProgressRange(nextRange);
    try {
      const progRes = await api.getProgressSummary(nextRange);
      setProgress(progRes);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleSaveProfile = async (updates) => {
    const res = await api.updateProfile(updates);
    setProfile(res.profile);
    setShowOnboarding(false);
    showToast('Profile preferences saved.');
  };

  const handleToggleTodayHabit = async (habit) => {
    const nextCompleted = !habit.completed;
    const nextQty = nextCompleted ? habit.target_value : 0;
    try {
      await api.logHabit({
        habit_id: habit.id,
        log_date: todayIso(),
        completed: nextCompleted,
        quantity: nextQty,
        notes: habit.notes || '',
      });
      await refreshHabitsAndProgress(selectedDate, progressRange);
      showToast(nextCompleted ? `${habit.title} marked complete!` : `${habit.title} unmarked.`);
    } catch (err) {
      showToast(err.message || 'Could not update habit.');
    }
  };

  const handleUpdateHabitLog = async (payload) => {
    try {
      await api.logHabit(payload);
      await refreshHabitsAndProgress(payload.log_date || selectedDate, progressRange);
    } catch (err) {
      showToast(err.message || 'Could not save habit log.');
    }
  };

  const handleCreateHabit = async (payload) => {
    await api.createHabit(payload);
    await refreshHabitsAndProgress(selectedDate, progressRange);
    showToast('New habit added.');
  };

  const handleDeleteHabit = async (habitId) => {
    try {
      await api.deleteHabit(habitId);
      await refreshHabitsAndProgress(selectedDate, progressRange);
      showToast('Habit removed.');
    } catch (err) {
      showToast(err.message || 'Could not delete habit.');
    }
  };

  const handleWorkoutCreated = (plan) => {
    setWorkouts((prev) => [plan, ...prev]);
    showToast('Workout plan saved.');
  };

  const handleCompleteWorkout = async (planId) => {
    try {
      const res = await api.completeWorkout(planId);
      setWorkouts((prev) => prev.map((w) => (w.id === planId ? res.workout : w)));
      await refreshHabitsAndProgress(selectedDate, progressRange);
      showToast('Workout completed and logged to habits!');
    } catch (err) {
      showToast(err.message || 'Could not mark workout complete.');
    }
  };

  const handleQuickCoachPrompt = (text) => {
    setPendingCoachPrompt(text);
    setActiveTab('coach');
  };

  const handleAuthenticated = async (newSession) => {
    setSession(newSession);
    setLoading(true);
    await loadAll(progressRange, selectedDate);
    showToast('Signed in with Supabase cloud sync.');
  };

  const handleSignOut = async () => {
    supabaseSignOut();
    setSession(null);
    setLoading(true);
    await loadAll(progressRange, selectedDate);
    showToast('Signed out. Switched to local mode.');
  };

  return (
    <>
      <Layout
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        health={health}
        profile={profile}
        session={session}
        onOpenAuth={() => setShowAuthModal(true)}
        onSignOut={handleSignOut}
      >
        {loading ? (
          <div className="flex min-h-[380px] flex-col items-center justify-center gap-3 text-[#2D6A4F]">
            <IconLoader className="h-8 w-8" />
            <p className="text-sm font-semibold">Loading FitSaathi AI…</p>
          </div>
        ) : backendError ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-lg font-bold text-red-800">Backend Connection Needed</h2>
            <p className="mt-2 text-sm text-[#52665E]">{backendError}</p>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-[#16392A] p-3 text-left text-xs text-[#D8F3DC]">
{`cd backend
python app.py`}
            </pre>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                loadAll(progressRange, selectedDate);
              }}
              className="mt-5 rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#16392A]"
            >
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardPage
                profile={profile}
                habits={todayHabits}
                progress={progress}
                workouts={workouts}
                onToggleHabit={handleToggleTodayHabit}
                onSelectTab={setActiveTab}
                onQuickCoachPrompt={handleQuickCoachPrompt}
                onCompleteWorkout={handleCompleteWorkout}
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
            )}
            {activeTab === 'coach' && (
              <CoachPage
                profile={profile}
                health={health}
                pendingPrompt={pendingCoachPrompt}
                onConsumePendingPrompt={() => setPendingCoachPrompt('')}
              />
            )}
            {activeTab === 'workouts' && (
              <WorkoutsPage
                profile={profile}
                health={health}
                workouts={workouts}
                onWorkoutCreated={handleWorkoutCreated}
                onCompleteWorkout={handleCompleteWorkout}
              />
            )}
            {activeTab === 'habits' && (
              <HabitsPage
                selectedDate={selectedDate}
                onSelectDate={handleSelectDate}
                habits={habits}
                onUpdateHabitLog={handleUpdateHabitLog}
                onCreateHabit={handleCreateHabit}
                onDeleteHabit={handleDeleteHabit}
              />
            )}
            {activeTab === 'progress' && (
              <ProgressPage
                progress={progress}
                range={progressRange}
                onChangeRange={handleChangeRange}
              />
            )}
            {activeTab === 'nutrition' && (
              <NutritionPage profile={profile} health={health} />
            )}
            {activeTab === 'profile' && (
              <ProfilePage
                profile={profile}
                health={health}
                session={session}
                onSaveProfile={handleSaveProfile}
                onOpenAuth={() => setShowAuthModal(true)}
                onSignOut={handleSignOut}
              />
            )}
          </>
        )}
      </Layout>

      {showOnboarding && (
        <OnboardingModal
          profile={profile}
          onSave={handleSaveProfile}
          onSkip={() => setShowOnboarding(false)}
        />
      )}

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white shadow-lg lg:bottom-6"
        >
          {toast}
        </div>
      )}
    </>
  );
}
