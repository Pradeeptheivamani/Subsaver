import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  DollarSign,
  Lock,
  ShieldCheck,
  Sparkles,
  Smartphone,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import SlackIntroScreen from './SlackIntroScreen';
import { Logo } from '../ui/Logo';
import MilkTextMotion from './MilkTextMotion';

export default function LandingPage() {
  const { mode, setMode } = useTheme();
  const [showIntro, setShowIntro] = useState(false);

  const cycleTheme = () => {
    if (mode === 'light') setMode('dark');
    else if (mode === 'dark') setMode('system');
    else setMode('light');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Slack-style Intro Screen Animation */}
      {showIntro && <SlackIntroScreen onComplete={() => setShowIntro(false)} />}

      {/* Top navigation */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <Logo size="lg" className="drop-shadow-xs" />
          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">SubSaver</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowIntro(true)}
            aria-label="Replay intro animation"
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-xs hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Sparkles size={13} className="text-amber-500" />
            <span className="hidden sm:inline">Intro Animation</span>
          </button>
          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Toggle theme mode"
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-xs hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {mode === 'light' && <Sun size={14} />}
            {mode === 'dark' && <Moon size={14} />}
            {mode === 'system' && <Monitor size={14} />}
            <span className="hidden sm:inline capitalize">{mode}</span>
          </button>
          <Link
            to="/login"
            className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400"
          >
            Log in
          </Link>
          <Link
            to="/signup"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
          >
            Sign up
            <ArrowRight size={14} />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-5xl px-6 pt-16 pb-20 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300">
          <Sparkles size={14} />
          Built for India • UPI AutoPay & Card Mandate Reminders
        </div>
        {/* Fluid Kinetic Milk Motion Typography Headline */}
        <MilkTextMotion />
        <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600 dark:text-slate-300">
          Track renewals, free trial expirations, and recurring UPI AutoPay mandates before your account gets debited. Private, offline-first, and zero bank access.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/app"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-base font-bold text-white shadow-lg transition hover:bg-indigo-500 active:scale-95"
          >
            Launch Tracker
            <ArrowRight size={18} />
          </Link>
          <a
            href="#how-it-works"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            See How It Works
          </a>
        </div>
      </section>

      {/* 3 Feature Cards */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <BellRing size={24} />
            </div>
            <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
              UPI AutoPay & Trial Alerts
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Know exactly when free trials expire and auto-convert. Get reminders before UPI AutoPay or credit card mandates auto-debit your funds.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <DollarSign size={24} />
            </div>
            <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
              Plan Optimizer & Split Cost
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Compare 12 months of monthly renewals vs. discounted annual plans to see exact rupee savings. Calculate per-person split costs effortlessly.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <CalendarDays size={24} />
            </div>
            <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
              Interactive Calendar & .ics Export
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              View renewal dots across any month with end-of-month rollover safety. Add events directly to Google Calendar or Apple Calendar.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works (3 Steps) */}
      <section id="how-it-works" className="mx-auto max-w-5xl px-6 py-16">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            How It Works
          </h2>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Take full control of your recurring expenses in under two minutes
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white shadow-md">
              1
            </div>
            <h4 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Select or Add</h4>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Pick popular Indian services like Netflix, Spotify, JioHotstar, or manually enter custom bills.
            </p>
          </div>

          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white shadow-md">
              2
            </div>
            <h4 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Set Cycle & Dates</h4>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Specify billing cycle, next renewal date, trial conversion amounts, and monthly budget limits.
            </p>
          </div>

          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white shadow-md">
              3
            </div>
            <h4 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Save & Stay Notified</h4>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Get timely warnings before charges hit, cancel unneeded services, and optimize annual plan savings.
            </p>
          </div>
        </div>
      </section>

      {/* Privacy Section */}
      <section className="mx-auto max-w-4xl px-6 py-12">
        <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-slate-100 p-8 shadow-sm dark:border-indigo-950 dark:from-indigo-950/30 dark:to-slate-900">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md">
              <ShieldCheck size={28} />
            </div>
            <div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                Your data stays on this device. We don't connect to your bank or UPI.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                SubSaver is completely local. Your financial information, subscription names, and payment details are saved solely in your browser's local storage. No accounts, no trackers, no bank account access or third-party APIs.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <CheckCircle2 size={16} className="text-emerald-500" />
              100% Client-Side Storage
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Lock size={16} className="text-emerald-500" />
              Zero Bank Credentials Needed
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Smartphone size={16} className="text-emerald-500" />
              Full CSV & .ics Export Freedom
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-5xl px-6 pt-8 pb-20 text-center">
        <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">
          Ready to take charge of your subscriptions?
        </h2>
        <div className="mt-6">
          <Link
            to="/app"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-8 py-4 text-base font-bold text-white shadow-xl transition hover:bg-indigo-500 active:scale-95"
          >
            Get Started Now — It's Free
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        SubSaver • Private subscription management for India • Stored in localStorage
      </footer>
    </div>
  );
}

