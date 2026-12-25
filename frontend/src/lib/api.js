/**
 * FitSaathi AI frontend API client.
 * Communicates ONLY with the Flask backend — never holds Sarvam secret keys.
 */

import { getStoredAccessToken } from './supabase.js';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  const token = getStoredAccessToken();
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      'Cannot reach the FitSaathi backend. Make sure Flask is running on port 5000.'
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),

  getProfile: () => request('/api/profile'),
  updateProfile: (payload) =>
    request('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  coachChat: ({ message, mode = 'coach', language_code = 'en-IN', history = [] }) =>
    request('/api/coach/chat', {
      method: 'POST',
      body: JSON.stringify({ message, mode, language_code, history }),
    }),

  listWorkouts: () => request('/api/workouts'),
  generateWorkout: (payload) =>
    request('/api/workouts/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  completeWorkout: (planId) =>
    request(`/api/workouts/${encodeURIComponent(planId)}/complete`, {
      method: 'POST',
    }),

  getHabits: (dateStr) =>
    request(`/api/habits${dateStr ? `?date=${encodeURIComponent(dateStr)}` : ''}`),
  logHabit: ({ habit_id, log_date, completed, quantity, notes = '' }) =>
    request('/api/habits', {
      method: 'POST',
      body: JSON.stringify({ action: 'log', habit_id, log_date, completed, quantity, notes }),
    }),
  createHabit: ({ title, habit_type, target_value, unit }) =>
    request('/api/habits', {
      method: 'POST',
      body: JSON.stringify({ action: 'create', title, habit_type, target_value, unit }),
    }),
  updateHabit: ({ habit_id, ...updates }) =>
    request('/api/habits', {
      method: 'POST',
      body: JSON.stringify({ action: 'update', habit_id, ...updates }),
    }),
  deleteHabit: (habitId) =>
    request(`/api/habits/${encodeURIComponent(habitId)}`, {
      method: 'DELETE',
    }),

  getProgressSummary: (range = '7d') =>
    request(`/api/progress/summary?range=${encodeURIComponent(range)}`),

  transcribeAudio: (blob, { filename = 'recording.webm', language_code = 'auto', mode = 'transcribe' } = {}) => {
    const form = new FormData();
    form.append('file', blob, filename);
    form.append('language_code', language_code);
    form.append('mode', mode);
    return request('/api/voice/transcribe', {
      method: 'POST',
      body: form,
    });
  },

  speakText: ({ text, language_code = 'en-IN', speaker = 'shubh', pace = 1.0 }) =>
    request('/api/voice/speak', {
      method: 'POST',
      body: JSON.stringify({ text, language_code, speaker, pace }),
    }),
};
