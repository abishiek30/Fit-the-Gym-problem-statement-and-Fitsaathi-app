import React, { useState } from 'react';
import { isSupabaseFrontendConfigured, signInWithEmail, signUpWithEmail } from '../lib/supabase.js';
import { IconX } from './Icons.jsx';

export default function AuthModal({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState('signin'); // signin | signup
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        const session = await signInWithEmail(email, password);
        onAuthenticated?.(session);
        onClose();
      } else {
        const res = await signUpWithEmail(email, password, displayName);
        if (res.access_token) {
          onAuthenticated?.(res);
          onClose();
        } else {
          setInfo('Account created! Please check your email to confirm before signing in.');
        }
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F291E]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#17241E]">
            {mode === 'signin' ? 'Sign in to Supabase Sync' : 'Create FitSaathi Account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#52665E] hover:bg-[#EFF8F1]"
            aria-label="Close"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        {!isSupabaseFrontendConfigured ? (
          <div className="mt-4 space-y-3 text-sm text-[#52665E]">
            <div className="rounded-2xl border border-[#DCE7DF] bg-[#F6F9F6] p-4">
              <p className="font-semibold text-[#1B4332]">Local Demo Persistence Active</p>
              <p className="mt-1 leading-relaxed">
                Your profile, habits, and workout plans are saved locally in Flask&apos;s SQLite database.
                To enable multi-device cloud accounts with Supabase:
              </p>
              <ol className="mt-2 list-inside list-decimal space-y-1 text-xs">
                <li>Run <code className="rounded bg-white px-1 py-0.5">supabase/schema.sql</code> in Supabase SQL Editor.</li>
                <li>Set <code className="rounded bg-white px-1 py-0.5">SUPABASE_URL</code> and <code className="rounded bg-white px-1 py-0.5">SUPABASE_ANON_KEY</code> in <code className="rounded bg-white px-1 py-0.5">backend/.env</code>.</li>
                <li>Set <code className="rounded bg-white px-1 py-0.5">VITE_SUPABASE_URL</code> and <code className="rounded bg-white px-1 py-0.5">VITE_SUPABASE_ANON_KEY</code> in <code className="rounded bg-white px-1 py-0.5">frontend/.env</code>.</li>
              </ol>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#1B4332] py-2.5 text-sm font-semibold text-white hover:bg-[#16392A]"
            >
              Continue in Local Mode
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-[#17241E]">Display name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17241E]">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DCE7DF] bg-[#F8FAF8] px-3 py-2 text-sm focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
              />
            </div>

            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
            {info && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{info}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#1B4332] py-2.5 text-sm font-semibold text-white hover:bg-[#16392A] disabled:opacity-60"
            >
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError('');
                setInfo('');
              }}
              className="w-full text-center text-xs font-semibold text-[#2D6A4F] hover:underline"
            >
              {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
