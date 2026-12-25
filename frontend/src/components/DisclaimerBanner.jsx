import React from 'react';
import { IconShield } from './Icons.jsx';

export default function DisclaimerBanner({ compact = false, text }) {
  const message =
    text ||
    'FitSaathi AI offers general wellness and fitness guidance only — not medical advice, diagnosis, or certified personal training. Stop if you feel pain, dizziness, or unusual discomfort.';

  if (compact) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
        <IconShield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
        <p className="leading-relaxed">{message}</p>
      </div>
    );
  }

  return (
    <footer className="mt-8 rounded-2xl border border-[#DCE7DF] bg-white px-4 py-3.5 text-xs text-[#52665E]">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EFF8F1] text-[#2D6A4F]">
          <IconShield className="h-3.5 w-3.5" />
        </div>
        <div>
          <p className="font-semibold text-[#1B4332]">Responsible AI & Wellness Notice</p>
          <p className="mt-0.5 leading-relaxed">{message}</p>
        </div>
      </div>
    </footer>
  );
}
