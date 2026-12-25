import React, { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { IconLoader, IconStop, IconVolume } from './Icons.jsx';

export default function AudioPlayerButton({
  text,
  languageCode = 'en-IN',
  speaker = 'shubh',
  pace = 1.0,
  sarvamConfigured = false,
  label = 'Listen',
  className = '',
  autoPlayTrigger = 0,
}) {
  const [status, setStatus] = useState('idle'); // idle | loading | playing | error
  const [errorMsg, setErrorMsg] = useState('');
  const [usedFallback, setUsedFallback] = useState(false);
  const audioRef = useRef(null);
  const lastTriggerRef = useRef(0);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setStatus('idle');
    setUsedFallback(false);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  const playBrowserFallback = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setStatus('error');
      setErrorMsg('Audio playback requires SARVAM_API_KEY (Bulbul) in backend/.env.');
      return;
    }
    const clean = text.replace(/[*_`#>•]+/g, ' ').replace(/\s+/g, ' ').trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = languageCode;
    utter.rate = Math.min(1.5, Math.max(0.75, pace));
    utter.onend = () => {
      setStatus('idle');
      setUsedFallback(false);
    };
    utter.onerror = () => {
      setStatus('error');
      setErrorMsg('Browser voice preview could not play.');
      setUsedFallback(false);
    };
    setUsedFallback(true);
    setStatus('playing');
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  const handlePlay = async () => {
    if (status === 'playing' || status === 'loading') {
      stopPlayback();
      return;
    }
    if (!text?.trim()) return;

    setErrorMsg('');
    setUsedFallback(false);
    setStatus('loading');

    try {
      const res = await api.speakText({
        text: text.slice(0, 2400),
        language_code: languageCode,
        speaker,
        pace,
      });
      const audio = new Audio(`data:${res.mime_type || 'audio/wav'};base64,${res.audio_base64}`);
      audioRef.current = audio;
      audio.onended = () => {
        setStatus('idle');
        audioRef.current = null;
      };
      audio.onerror = () => {
        setStatus('error');
        setErrorMsg('Unable to decode Bulbul audio response.');
        audioRef.current = null;
      };
      setStatus('playing');
      await audio.play();
    } catch (err) {
      if (err.status === 503 && !sarvamConfigured) {
        // Transparent local voice preview when key is not set yet
        playBrowserFallback();
        setErrorMsg('Previewing via browser voice (add SARVAM_API_KEY for Sarvam Bulbul).');
        return;
      }
      setStatus('error');
      setErrorMsg(err.message || 'Voice synthesis failed.');
    }
  };

  useEffect(() => {
    if (autoPlayTrigger > 0 && autoPlayTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = autoPlayTrigger;
      handlePlay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlayTrigger]);

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handlePlay}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
          status === 'playing'
            ? 'border-[#2D6A4F] bg-[#1B4332] text-white'
            : 'border-[#DCE7DF] bg-white text-[#1B4332] hover:border-[#74C69D] hover:bg-[#EFF8F1]'
        } ${className}`}
        title={status === 'playing' ? 'Stop audio' : 'Read aloud with Sarvam Bulbul'}
      >
        {status === 'loading' ? (
          <IconLoader className="h-3.5 w-3.5" />
        ) : status === 'playing' ? (
          <IconStop className="h-3 w-3" />
        ) : (
          <IconVolume className="h-3.5 w-3.5" />
        )}
        <span>
          {status === 'loading'
            ? 'Generating...'
            : status === 'playing'
              ? usedFallback
                ? 'Stop preview'
                : 'Stop'
              : label}
        </span>
      </button>
      {errorMsg && (
        <span className={`max-w-[260px] text-[11px] leading-snug ${status === 'error' ? 'text-red-600' : 'text-[#52665E]'}`}>
          {errorMsg}
        </span>
      )}
    </div>
  );
}
