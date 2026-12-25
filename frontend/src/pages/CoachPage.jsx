import React, { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { BULBUL_SPEAKERS, COACH_STARTERS, LANGUAGES } from '../lib/constants.js';
import AudioPlayerButton from '../components/AudioPlayerButton.jsx';
import VoiceRecorder from '../components/VoiceRecorder.jsx';
import DisclaimerBanner from '../components/DisclaimerBanner.jsx';
import { IconSend, IconShield, IconSpark, IconTrash, IconX } from '../components/Icons.jsx';

const CHAT_STORAGE_KEY = 'fitsaathi_coach_history_v1';

const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Namaste! I am FitSaathi AI, your everyday fitness and healthy-habit companion. Ask me for a starter workout, a gentle mobility stretch, consistency tips, or speak in your preferred language using the microphone button.',
  source: 'welcome',
  language_code: 'en-IN',
};

function loadSavedMessages() {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [WELCOME_MSG];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed.slice(-30) : [WELCOME_MSG];
  } catch {
    return [WELCOME_MSG];
  }
}

export default function CoachPage({
  profile,
  health,
  pendingPrompt,
  onConsumePendingPrompt,
}) {
  const [messages, setMessages] = useState(loadSavedMessages);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState(profile?.preferred_language || 'en-IN');
  const [speaker, setSpeaker] = useState(profile?.preferred_voice || 'shubh');
  const [pace, setPace] = useState(1.0);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [sending, setSending] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [transcriptDraft, setTranscriptDraft] = useState(null); // { text, detectedLang }
  const [autoPlayId, setAutoPlayId] = useState(null);
  const [autoPlaySeq, setAutoPlaySeq] = useState(0);
  const bottomRef = useRef(null);

  const sarvamConfigured = Boolean(health?.integrations?.sarvam_ai?.configured);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore storage errors
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    if (profile?.preferred_language) setLanguage(profile.preferred_language);
    if (profile?.preferred_voice) setSpeaker(profile.preferred_voice);
  }, [profile?.preferred_language, profile?.preferred_voice]);

  const sendMessage = async (textToSend, overrideLang) => {
    const trimmed = (textToSend || '').trim();
    if (!trimmed || sending) return;

    const lang = overrideLang || language;
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      language_code: lang,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setTranscriptDraft(null);
    setVoiceError('');
    setSending(true);

    try {
      const res = await api.coachChat({
        message: trimmed,
        mode: 'coach',
        language_code: lang,
        history: historyPayload,
      });
      const replyId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'assistant',
          content: res.reply,
          source: res.source,
          model: res.model,
          notice: res.notice,
          safety_flag: res.safety_flag,
          language_code: res.language_code || lang,
        },
      ]);
      if (autoSpeak) {
        setAutoPlayId(replyId);
        setAutoPlaySeq((s) => s + 1);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: err.message || 'Sorry, I could not respond right now. Please try again.',
          source: 'error',
          language_code: lang,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt) {
      onConsumePendingPrompt?.();
      sendMessage(pendingPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const handleTranscript = (text, meta) => {
    setVoiceError('');
    setTranscriptDraft({
      text,
      detectedLang: meta?.language_code || language,
    });
  };

  const clearHistory = () => {
    setMessages([WELCOME_MSG]);
    try {
      localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      {/* Voice & Language Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE7DF] bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#52665E]">
            <span>Language:</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-xl border border-[#DCE7DF] bg-[#F6F9F6] px-2.5 py-1.5 text-xs font-semibold text-[#17241E] focus:border-[#2D6A4F] focus:outline-none"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.native})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#52665E]">
            <span>Bulbul Voice:</span>
            <select
              value={speaker}
              onChange={(e) => setSpeaker(e.target.value)}
              className="rounded-xl border border-[#DCE7DF] bg-[#F6F9F6] px-2.5 py-1.5 text-xs font-semibold text-[#17241E] focus:border-[#2D6A4F] focus:outline-none"
            >
              {BULBUL_SPEAKERS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} — {s.tone}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#52665E]">
            <span>Pace:</span>
            <select
              value={pace}
              onChange={(e) => setPace(Number(e.target.value))}
              className="tabular-nums rounded-xl border border-[#DCE7DF] bg-[#F6F9F6] px-2 py-1.5 text-xs font-semibold text-[#17241E] focus:border-[#2D6A4F] focus:outline-none"
            >
              <option value={0.85}>0.85×</option>
              <option value={1.0}>1.0×</option>
              <option value={1.15}>1.15×</option>
              <option value={1.3}>1.3×</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#17241E]">
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => setAutoSpeak(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD9D0] accent-[#1B4332]"
            />
            <span>Auto-speak replies</span>
          </label>
          <button
            type="button"
            onClick={clearHistory}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7DF] px-2.5 py-1.5 text-xs font-semibold text-[#52665E] hover:bg-red-50 hover:text-red-700"
            title="Clear chat history"
          >
            <IconTrash className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Chat Panel */}
      <div className="flex h-[calc(100vh-20rem)] min-h-[420px] max-h-[640px] flex-col overflow-hidden rounded-3xl border border-[#DCE7DF] bg-white shadow-xs">
        {/* Message Feed */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                    isUser
                      ? 'bg-[#1B4332] text-white'
                      : msg.safety_flag
                        ? 'border border-amber-300 bg-amber-50 text-amber-950'
                        : msg.source === 'error'
                          ? 'border border-red-200 bg-red-50 text-red-900'
                          : 'border border-[#DCE7DF] bg-[#F6F9F6] text-[#17241E]'
                  }`}
                >
                  {!isUser && (
                    <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1 text-[#1B4332]">
                        {msg.safety_flag ? <IconShield className="h-3.5 w-3.5 text-amber-700" /> : <IconSpark className="h-3.5 w-3.5 text-[#2D6A4F]" />}
                        FitSaathi Coach
                      </span>
                      {msg.source === 'sarvam' && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">Sarvam AI</span>
                      )}
                      {msg.source === 'demo_fallback' && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Starter fallback</span>
                      )}
                      {msg.safety_flag && (
                        <span className="rounded-full bg-amber-200 px-2 py-0.5 text-amber-900">Safety guidance</span>
                      )}
                    </div>
                  )}

                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.notice && (
                    <p className="mt-2 rounded-xl bg-white/75 px-2.5 py-1.5 text-[11px] text-[#52665E]">
                      {msg.notice}
                    </p>
                  )}

                  {!isUser && msg.source !== 'error' && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <AudioPlayerButton
                        text={msg.content}
                        languageCode={msg.language_code || language}
                        speaker={speaker}
                        pace={pace}
                        sarvamConfigured={sarvamConfigured}
                        label="Listen (Bulbul)"
                        autoPlayTrigger={autoPlayId === msg.id ? autoPlaySeq : 0}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#DCE7DF] bg-[#F6F9F6] px-4 py-3 text-sm text-[#52665E]">
                <span className="h-2 w-2 animate-bounce rounded-full bg-[#2D6A4F]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-[#2D6A4F] [animation-delay:0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-[#2D6A4F] [animation-delay:0.3s]" />
                <span className="ml-1 text-xs font-medium">Thinking…</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Starter Chips */}
        {messages.length <= 2 && (
          <div className="flex flex-wrap gap-2 border-t border-[#EDF3EF] bg-[#FAFCFA] px-4 py-2.5">
            {COACH_STARTERS.map((starter) => (
              <button
                key={starter}
                type="button"
                onClick={() => sendMessage(starter)}
                disabled={sending}
                className="rounded-full border border-[#DCE7DF] bg-white px-3 py-1 text-xs font-medium text-[#1B4332] transition hover:border-[#52B788] hover:bg-[#EFF8F1]"
              >
                {starter}
              </button>
            ))}
          </div>
        )}

        {/* Transcription Confirmation Bar (PDF Risk Mitigation: confirm voice before sending!) */}
        {transcriptDraft && (
          <div className="border-t border-[#B7E4C7] bg-[#EFF8F1] px-4 py-3">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1B4332]">
              <span>Confirm Saaras transcript before sending:</span>
              <button
                type="button"
                onClick={() => setTranscriptDraft(null)}
                className="rounded-lg p-1 text-[#52665E] hover:bg-white"
                aria-label="Discard transcript"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={transcriptDraft.text}
                onChange={(e) => setTranscriptDraft({ ...transcriptDraft, text: e.target.value })}
                className="flex-1 rounded-xl border border-[#74C69D] bg-white px-3 py-2 text-sm text-[#17241E] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => sendMessage(transcriptDraft.text, transcriptDraft.detectedLang)}
                className="rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16392A]"
              >
                Confirm &amp; Send
              </button>
            </div>
          </div>
        )}

        {voiceError && (
          <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
            {voiceError}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-[#DCE7DF] bg-white p-3"
        >
          <VoiceRecorder
            languageCode={language}
            mode="transcribe"
            disabled={sending}
            onTranscript={handleTranscript}
            onError={setVoiceError}
          />
          <input
            type="text"
            maxLength={1200}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about workouts, habits, stretching, or speak via Saaras…"
            className="min-w-0 flex-1 rounded-xl border border-[#DCE7DF] bg-[#F6F9F6] px-3.5 py-2.5 text-sm text-[#17241E] placeholder:text-[#6B8077] focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-white transition hover:bg-[#16392A] disabled:opacity-45"
            aria-label="Send message"
          >
            <IconSend className="h-4.5 w-4.5" />
          </button>
        </form>
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}
