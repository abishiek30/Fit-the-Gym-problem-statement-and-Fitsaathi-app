import React, { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { IconLoader, IconMic, IconStop } from './Icons.jsx';

/**
 * Voice input button powered by Sarvam Saaras (`saaras:v4`).
 * Records audio in the browser, posts multipart audio to Flask `/api/voice/transcribe`,
 * and invokes `onTranscript(text, meta)` so the parent can show the text for user
 * confirmation before sending (risk mitigation from project plan).
 */
export default function VoiceRecorder({
  languageCode = 'auto',
  mode = 'transcribe',
  disabled = false,
  onTranscript,
  onError,
  size = 'md',
}) {
  const [state, setState] = useState('idle'); // idle | recording | transcribing
  const [seconds, setSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const cleanupStream = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setSeconds(0);
  };

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      cleanupStream();
    };
  }, []);

  const pickMimeType = () => {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
  };

  const handleStart = async () => {
    if (disabled || state !== 'idle') return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError?.('Voice recording is not supported in this browser. Please type your message instead.');
      return;
    }

    onError?.('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const recordedType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: recordedType });
        cleanupStream();

        if (blob.size < 256) {
          setState('idle');
          onError?.('No speech was captured. Please hold the mic a little longer and try again.');
          return;
        }

        const ext = recordedType.includes('ogg')
          ? 'ogg'
          : recordedType.includes('mp4')
            ? 'm4a'
            : 'webm';

        setState('transcribing');
        try {
          const result = await api.transcribeAudio(blob, {
            filename: `fitsaathi-voice.${ext}`,
            language_code: languageCode,
            mode,
          });
          if (!result.transcript) {
            onError?.('Transcription came back empty. Please try speaking clearly or closer to your mic.');
          } else {
            onTranscript?.(result.transcript, result);
          }
        } catch (err) {
          onError?.(err.message || 'Voice transcription failed. Please try again or type your message.');
        } finally {
          setState('idle');
        }
      };

      recorder.start();
      setState('recording');
      setSeconds(0);
      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          if (prev >= 59) {
            recorder.stop();
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      cleanupStream();
      setState('idle');
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        onError?.('Microphone permission was denied. Enable mic access in your browser settings or type instead.');
      } else {
        onError?.('Could not access the microphone. Check your audio device or type your message.');
      }
    }
  };

  const handleStop = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const sizeClass = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={state === 'recording' ? handleStop : handleStart}
        disabled={disabled || state === 'transcribing'}
        aria-label={state === 'recording' ? 'Stop recording' : 'Start voice input with Sarvam Saaras'}
        title={
          state === 'recording'
            ? 'Stop recording & transcribe'
            : state === 'transcribing'
              ? 'Transcribing with Saaras...'
              : 'Speak with Sarvam Saaras'
        }
        className={`flex shrink-0 items-center justify-center rounded-xl transition disabled:opacity-50 ${sizeClass} ${
          state === 'recording'
            ? 'recording-pulse bg-red-600 text-white hover:bg-red-700'
            : state === 'transcribing'
              ? 'bg-[#EFF8F1] text-[#2D6A4F]'
              : 'border border-[#DCE7DF] bg-[#EFF8F1] text-[#1B4332] hover:border-[#52B788] hover:bg-[#D8F3DC]'
        }`}
      >
        {state === 'recording' ? (
          <IconStop className="h-4 w-4" />
        ) : state === 'transcribing' ? (
          <IconLoader className="h-4 w-4" />
        ) : (
          <IconMic className="h-4 w-4" />
        )}
      </button>
      {state === 'recording' && (
        <span className="tabular-nums text-xs font-semibold text-red-600">
          {String(Math.floor(seconds / 60)).padStart(1, '0')}:{String(seconds % 60).padStart(2, '0')}
        </span>
      )}
      {state === 'transcribing' && (
        <span className="text-xs font-medium text-[#2D6A4F]">Transcribing…</span>
      )}
    </div>
  );
}
