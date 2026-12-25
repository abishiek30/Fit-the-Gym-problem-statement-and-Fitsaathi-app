/**
 * Lightweight optional Supabase Auth REST helper (uses public anon key only).
 * When VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not set, the app runs
 * seamlessly in Local Demo Mode backed by Flask + SQLite persistence.
 */

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const SESSION_KEY = 'fitsaathi_supabase_session';

export const isSupabaseFrontendConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export function loadStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.access_token) return null;
    if (parsed.expires_at && Date.now() / 1000 > parsed.expires_at - 30) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session) {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      const expiresAt = session.expires_at || (Math.floor(Date.now() / 1000) + (session.expires_in || 3600));
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, expires_at: expiresAt }));
    }
  } catch {
    // ignore storage errors
  }
}

export function getStoredAccessToken() {
  return loadStoredSession()?.access_token || null;
}

async function authRequest(path, body) {
  if (!isSupabaseFrontendConfigured) {
    throw new Error('Supabase Auth is not configured in frontend/.env.');
  }
  const resp = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.msg || data.error_description || data.error || 'Authentication failed.');
  }
  return data;
}

export async function signInWithEmail(email, password) {
  const data = await authRequest('/token?grant_type=password', { email, password });
  saveStoredSession(data);
  return data;
}

export async function signUpWithEmail(email, password, displayName) {
  const data = await authRequest('/signup', {
    email,
    password,
    data: { display_name: displayName || email.split('@')[0] },
  });
  if (data.access_token) {
    saveStoredSession(data);
  }
  return data;
}

export function signOut() {
  saveStoredSession(null);
}
