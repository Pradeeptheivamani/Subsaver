import { useState, useEffect } from 'react';
import { Sparkles, ShieldCheck } from 'lucide-react';

interface SlackIntroScreenProps {
  onComplete: () => void;
}

const SLACK_QUOTES = [
  'Organizing recurring subscriptions...',
  'Checking UPI AutoPay & card mandates...',
  'Zero bank connection. 100% private.',
  'Track it. Skip it. Save it.',
];

export default function SlackIntroScreen({ onComplete }: SlackIntroScreenProps) {
  const [isLeaving, setIsLeaving] = useState(false);
  const [quoteIndex, setQuoteIndex] = useState(0);

  // Cycle playful quotes every 700ms
  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex(idx => (idx + 1) % SLACK_QUOTES.length);
    }, 700);
    return () => clearInterval(interval);
  }, []);

  // Total intro animation duration: ~2.2s then fade out
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLeaving(true);
    }, 2200);

    const finishTimer = setTimeout(() => {
      onComplete();
    }, 2800);

    return () => {
      clearTimeout(timer);
      clearTimeout(finishTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setIsLeaving(true);
    setTimeout(() => {
      onComplete();
    }, 400);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-white dark:bg-[#0B0F19] transition-all duration-700 ease-out select-none ${
        isLeaving ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      role="dialog"
      aria-label="Slack-style intro animation"
    >
      {/* Skip button in top right */}
      <button
        type="button"
        onClick={handleSkip}
        className="absolute top-6 right-6 inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-500 shadow-2xs hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition cursor-pointer"
      >
        <span>Skip</span>
        <span className="text-[10px] text-slate-400">✕</span>
      </button>

      {/* Main Content Area */}
      <div className="flex flex-col items-center text-center px-4 max-w-sm">
        {/* Slack-style 4-Color Grid Animation */}
        <div className="animate-slack-grid relative flex items-center justify-center mb-6">
          <div className="grid grid-cols-2 gap-2.5 p-1">
            {/* 1. Blue Pill (Top Left) */}
            <div className="animate-slack-pill-1 h-7 w-7 rounded-2xl bg-[#36C5F0] shadow-md shadow-[#36C5F0]/30 transform-gpu" />

            {/* 2. Green Pill (Top Right) */}
            <div className="animate-slack-pill-2 h-7 w-7 rounded-2xl bg-[#2EB67D] shadow-md shadow-[#2EB67D]/30 transform-gpu" />

            {/* 3. Yellow Pill (Bottom Left) */}
            <div className="animate-slack-pill-3 h-7 w-7 rounded-2xl bg-[#ECB22E] shadow-md shadow-[#ECB22E]/30 transform-gpu" />

            {/* 4. Red/Pink Pill (Bottom Right) */}
            <div className="animate-slack-pill-4 h-7 w-7 rounded-2xl bg-[#E01E5A] shadow-md shadow-[#E01E5A]/30 transform-gpu" />
          </div>
        </div>

        {/* Title with Slack-style clean font */}
        <div className="flex items-center gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
            SubSaver
          </h1>
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Sparkles size={12} />
          </span>
        </div>

        {/* Cycling Slack witty quote */}
        <div className="h-6 mt-2 flex items-center justify-center">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 transition-opacity duration-300">
            {SLACK_QUOTES[quoteIndex]}
          </p>
        </div>

        {/* Slack-style Progress Bar */}
        <div className="mt-6 h-1 w-44 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div className="animate-slack-progress h-full rounded-full bg-gradient-to-r from-[#36C5F0] via-[#2EB67D] to-[#ECB22E]" />
        </div>

        {/* Privacy reassurance badge */}
        <div className="mt-8 flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          <ShieldCheck size={13} className="text-emerald-500" />
          <span>Local storage • Offline-first</span>
        </div>
      </div>
    </div>
  );
}

