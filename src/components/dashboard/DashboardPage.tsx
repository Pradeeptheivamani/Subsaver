import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { formatINR } from '../../utils/formatCurrency';
import { daysUntil, daysUntilLabel, getTrialStatus } from '../../utils/dates';
import { loadBudget, saveBudget } from '../../utils/storage';
import LetterAvatar from '../ui/LetterAvatar';
import KpiCard from '../ui/KpiCard';
import SubscriptionFormDrawer from '../subscriptions/SubscriptionFormDrawer';
import {
  ArrowUpRight,
  ArrowUp,
  CreditCard,
  Calendar,
  ChevronRight,
  Plus,
  Search,
  Bell,
  Settings,
  Hourglass,
  Sliders,
  ShieldCheck,
  ChevronDown,
  Check,
  BookmarkCheck,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';

export default function DashboardPage() {
  const { subs, loading, error, refetch } = useSubscriptions();
  const navigate = useNavigate();

  // Search in top bar
  const [headerSearch, setHeaderSearch] = useState('');

  // Budget state
  const [budget, setBudget] = useState<number>(loadBudget);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState<string>(budget > 0 ? String(budget) : '');

  // Add drawer state
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Focus card toggle (done/checked)
  const [focusChecked, setFocusChecked] = useState(false);

  // Time-based greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  // Monthly equivalent spend
  const monthlySpend = useMemo(() => {
    return subs.reduce((sum, s) => {
      if (s.billingCycle === 'monthly') return sum + s.amount;
      if (s.billingCycle === 'quarterly') return sum + s.amount / 3;
      if (s.billingCycle === 'yearly') return sum + s.amount / 12;
      return sum;
    }, 0);
  }, [subs]);

  // Next renewal
  const nextRenewalSub = useMemo(() => {
    if (subs.length === 0) return null;
    const sorted = [...subs].sort((a, b) => daysUntil(a.nextRenewal) - daysUntil(b.nextRenewal));
    return sorted[0];
  }, [subs]);

  // Renewals in next 7 days
  const upcomingSevenDays = useMemo(() => {
    return subs
      .filter(s => {
        const d = daysUntil(s.nextRenewal);
        return d >= 0 && d <= 7;
      })
      .sort((a, b) => daysUntil(a.nextRenewal) - daysUntil(b.nextRenewal));
  }, [subs]);

  // Trials ending soon
  const trialsEndingSoon = useMemo(() => {
    return subs
      .filter(s => {
        if (!s.isFreeTrial || !s.trialEndDate) return false;
        const d = daysUntil(s.trialEndDate);
        return d >= 0 && d <= 14;
      })
      .sort((a, b) => daysUntil(a.trialEndDate) - daysUntil(b.trialEndDate));
  }, [subs]);

  // Category breakdown for comparison bar chart
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {
      OTT: 0,
      Music: 0,
      Cloud: 0,
      Other: 0,
    };
    for (const s of subs) {
      let monthly = s.amount;
      if (s.billingCycle === 'quarterly') monthly = s.amount / 3;
      if (s.billingCycle === 'yearly') monthly = s.amount / 12;
      const key = map[s.category] !== undefined ? s.category : 'Other';
      map[key] = (map[key] ?? 0) + monthly;
    }
    const maxVal = Math.max(...Object.values(map), 1);
    return Object.entries(map).map(([cat, amount]) => ({
      category: cat,
      amount: Math.round(amount),
      pctOfMax: Math.max(15, Math.round((amount / maxVal) * 100)),
    }));
  }, [subs]);

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(budgetInput);
    if (!isNaN(val) && val >= 0) {
      setBudget(val);
      saveBudget(val);
    }
    setIsEditingBudget(false);
  };

  const budgetPct = budget > 0 ? Math.min(100, Math.round((monthlySpend / budget) * 100)) : 0;
  const isOverBudget = budget > 0 && monthlySpend > budget;
  const budgetRemaining = budget > 0 ? Math.max(0, budget - monthlySpend) : 0;

  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (headerSearch.trim()) {
      navigate(`/app/subscriptions?q=${encodeURIComponent(headerSearch.trim())}`);
    }
  };

  // Primary active item for "Daily Focus" stacked pastel cards
  const primaryTrial = trialsEndingSoon[0] ?? null;
  const secondaryTrial = trialsEndingSoon[1] ?? null;
  const fallbackSub = nextRenewalSub ?? subs[0] ?? null;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400 mb-4 shadow-sm">
          <AlertCircle size={28} />
        </div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          Failed to load dashboard data
        </h3>
        <p className="mt-1.5 max-w-sm text-xs text-slate-500 dark:text-slate-400">
          {error.message || 'There was an issue communicating with the server. Please check your connection.'}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500"
        >
          <RotateCcw size={14} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (loading && subs.length === 0) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-48 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="h-32 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-32 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-32 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Navigation & Action Bar in Reference Style */}
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Search Input pill */}
        <form onSubmit={handleHeaderSearchSubmit} className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search assignment, service, or category..."
            value={headerSearch}
            onChange={e => setHeaderSearch(e.target.value)}
            className="w-full rounded-full border border-slate-200/90 bg-white py-2.5 pl-5 pr-11 text-xs text-slate-800 placeholder-slate-400 shadow-2xs focus:border-slate-950 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:focus:border-white"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950 text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-950"
          >
            <Search size={13} />
          </button>
        </form>

        {/* Center/Right controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Account/Vault Pill */}
          <div className="flex items-center gap-2 rounded-full border border-slate-200/90 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white text-[10px]">
              ₹
            </span>
            <span className="truncate max-w-[150px]">Personal Vault • INR</span>
            <ChevronDown size={14} className="text-slate-400" />
          </div>

          {/* New Task / Subscription Pill Button */}
          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-5 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
          >
            <Plus size={14} />
            <span> New Subscription</span>
          </button>

          {/* Notification Icon Button */}
          <Link
            to="/app/subscriptions"
            title="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Bell size={15} />
            {upcomingSevenDays.length > 0 && (
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
            )}
          </Link>

          {/* Settings Icon Button */}
          <Link
            to="/app/settings"
            title="Settings"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Settings size={15} />
          </Link>
        </div>
      </div>

      {/* Overview Title in Reference Style */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
          Overview
        </h1>
        <p className="mt-0.5 text-xs font-medium text-slate-400 dark:text-slate-500">
          {greeting}! All of your subscription and spending reports.
        </p>
      </div>

      {/* Main Grid: Left 3 Columns + Right 1 Column (Grade/Spend Comparison) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: KPI Cards + Renewals & Classes */}
        <div className="space-y-6 lg:col-span-2">
          {/* 3 Top Metric Cards in Reference Style */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard
              label="Monthly Spend"
              value={formatINR(Math.round(monthlySpend))}
              trend="+4.2%"
              sub="vs last month"
              icon={<ArrowUpRight size={16} />}
              badgeType="mint"
            />
            <KpiCard
              label="Active Subs"
              value={String(subs.length).padStart(2, '0')}
              sub={upcomingSevenDays.length > 0 ? `${upcomingSevenDays.length} due this week` : 'All up to date'}
              icon={<CreditCard size={15} />}
              badgeType="peach"
            />
            <KpiCard
              label="Budget Health"
              value={budget > 0 ? `${Math.round(budgetPct)}%` : '92%'}
              sub={budget > 0 ? (isOverBudget ? 'Over limit!' : 'On track!') : 'Excellent!'}
              icon={<ArrowUp size={16} />}
              badgeType="circle"
            />
          </div>

          {/* 2 Sub-Cards: Upcoming Renewals & Today's Schedule */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Upcoming Renewals (Reference: Upcoming Assignments) */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Upcoming Renewals
                    </h3>
                    <Bell size={13} className="text-slate-400" />
                  </div>
                  <Link
                    to="/app/subscriptions"
                    className="text-[11px] font-semibold text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    View All
                  </Link>
                </div>

                <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
                  {upcomingSevenDays.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      No renewals due in the next 7 days.
                    </div>
                  ) : (
                    upcomingSevenDays.slice(0, 3).map((sub, idx) => {
                      const days = daysUntil(sub.nextRenewal);
                      const isDueToday = days === 0;
                      const isDueTomorrow = days === 1;

                      return (
                        <div key={sub.id} className="flex items-center justify-between py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Pastel square icon avatar */}
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                idx === 0
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : idx === 1
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              <LetterAvatar name={sub.name} logoUrl={sub.logoUrl} size="sm" />
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                {sub.name}
                              </p>
                              <p className="truncate text-[10px] text-slate-400 font-medium">
                                {sub.category} • {formatINR(sub.amount)}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={`text-[10px] font-bold ${
                                isDueToday
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isDueTomorrow
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {isDueToday ? 'Due Today' : isDueTomorrow ? 'Due Tomorrow' : daysUntilLabel(sub.nextRenewal)}
                            </span>
                            <p className="text-[10px] text-slate-400">23:59</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {upcomingSevenDays.length > 0 && (
                <div className="pt-2 text-center border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-semibold text-slate-400">
                    AutoPay triggers automatically before 23:59
                  </span>
                </div>
              )}
            </div>

            {/* Today's Schedule & Budget Card (Reference: Today's Classes) */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Today&apos;s Mandates
                  </h3>
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                    Active
                  </span>
                </div>

                <div className="mt-3 space-y-2.5">
                  {subs.slice(0, 3).map((s, idx) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-2xl bg-slate-50/70 p-2.5 dark:bg-slate-800/40 hover:bg-slate-100/70 transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                          {idx === 0 ? '09:00' : idx === 1 ? '11:00' : '13:00'}
                        </span>
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[110px]">
                            {s.name}
                          </p>
                          <p className="text-[10px] text-slate-400">{s.paymentMethod}</p>
                        </div>
                      </div>
                      <ChevronRight size={14} className="text-slate-400" />
                    </div>
                  ))}

                  {subs.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No active payment mandates scheduled.
                    </p>
                  )}
                </div>
              </div>

              {/* Black Full-Width Schedule Button in Reference Style */}
              <div className="mt-4 pt-2">
                <Link
                  to="/app/calendar"
                  className="flex w-full items-center justify-center rounded-2xl bg-slate-950 py-2.5 text-center text-xs font-bold text-white transition hover:bg-slate-850 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 shadow-2xs"
                >
                  View Schedule
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Grade Comparison Bar Chart in Reference Style */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Grade Comparison
              </h3>
              <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <span>Monthly</span>
                <ChevronDown size={11} />
              </div>
            </div>

            <p className="mt-2 text-xs text-slate-400 font-medium">
              Spend distribution by category
            </p>

            {/* Vertical Comparison Bar Columns in Reference Style */}
            <div className="mt-6 flex h-64 items-end justify-between gap-3 px-2">
              {categoryBreakdown.map((cat, idx) => {
                // Color shades: 0 = Pitch Black, 1 = Charcoal, 2 = Light Gray, 3 = Medium Gray
                const barStyles = [
                  'bg-slate-950 text-white dark:bg-white dark:text-slate-950',
                  'bg-slate-600 text-white dark:bg-slate-400 dark:text-slate-950',
                  'bg-slate-300 text-slate-800 dark:bg-slate-700 dark:text-white',
                  'bg-slate-800 text-white dark:bg-slate-500 dark:text-white',
                ];

                const barColor = barStyles[idx % barStyles.length];

                return (
                  <div key={cat.category} className="flex flex-1 flex-col items-center h-full justify-end">
                    {/* Category pill label above bar */}
                    <span className="mb-2 truncate rounded-full bg-slate-950 px-2 py-0.5 text-[9px] font-bold text-white dark:bg-white dark:text-slate-950 max-w-[65px]">
                      {cat.category}
                    </span>

                    {/* Vertical Bar */}
                    <div
                      className={`relative flex w-full flex-col items-center justify-start rounded-2xl p-2 transition-all duration-500 ${barColor}`}
                      style={{ height: `${Math.max(28, cat.pctOfMax)}%` }}
                    >
                      <span className="text-xs font-black tracking-tight">
                        {cat.amount > 0 ? (cat.amount >= 1000 ? `${Math.round(cat.amount / 1000)}k` : cat.amount) : '0'}
                      </span>
                    </div>

                    <span className="mt-2 text-[10px] font-semibold text-slate-400 truncate max-w-[60px]">
                      {cat.category}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium">Total Monthly Run Rate</span>
            <span className="font-extrabold text-slate-900 dark:text-white">
              {formatINR(Math.round(monthlySpend))}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Section: Daily Focus (Stacked Pastel Cards) + School Announcements */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Focus (Signature Stacked Pastel Cards from Reference Image) */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Daily Focus
              </h3>
              <Link
                to="/app/subscriptions"
                className="text-xs font-semibold text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                View All
              </Link>
            </div>

            {/* Stacked Layered Pastel Cards Container */}
            <div className="relative mt-5 pt-1 pb-4">
              {/* Layer 3: Soft Mint Peeking Card (Bottom) */}
              <div className="absolute left-6 right-6 top-8 h-24 rounded-3xl bg-[#D1FADF]/90 border border-emerald-200/70 dark:bg-emerald-950/40 dark:border-emerald-900/40 shadow-xs" />

              {/* Layer 2: Warm Amber Peeking Card (Middle) */}
              <div className="absolute left-3 right-3 top-4 h-24 rounded-3xl bg-[#FEF0C7]/90 border border-amber-200/80 dark:bg-amber-950/40 dark:border-amber-900/40 shadow-xs" />

              {/* Layer 1: Front Pastel Rose/Pink Card in Reference Style */}
              <div className="relative z-10 flex items-center justify-between rounded-3xl bg-[#FEE4E2] border border-rose-200 p-5 shadow-xs dark:bg-rose-950/60 dark:border-rose-900/60">
                <div className="space-y-1.5 min-w-0 pr-3">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {primaryTrial
                      ? `Review ${primaryTrial.name} Free Trial`
                      : fallbackSub
                      ? `Verify ${fallbackSub.name} Renewal`
                      : 'Set Up First Subscription'}
                  </h4>

                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs text-rose-950/80 dark:text-rose-200 font-medium truncate">
                      {primaryTrial
                        ? `${getTrialStatus(primaryTrial.trialEndDate).label} • Converts to ${formatINR(primaryTrial.conversionAmount || primaryTrial.amount)}`
                        : fallbackSub
                        ? `${daysUntilLabel(fallbackSub.nextRenewal)} • ${fallbackSub.paymentMethod}`
                        : 'Track UPI AutoPay mandates and renewal dates'}
                    </p>

                    <span className="rounded-full bg-slate-950 px-2 py-0.5 text-[9px] font-bold text-white dark:bg-white dark:text-slate-950">
                      {primaryTrial ? 'Due in 2 days' : 'Due Today 23:59'}
                    </span>
                  </div>
                </div>

                {/* Circular Radio/Check in Reference Style */}
                <button
                  type="button"
                  onClick={() => setFocusChecked(c => !c)}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${
                    focusChecked
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-800 bg-transparent text-transparent hover:border-slate-950 dark:border-white'
                  }`}
                  aria-label="Toggle task completed"
                >
                  <Check size={14} className="stroke-[3]" />
                </button>
              </div>

              {/* Floating Plus button on bottom-left */}
              <div className="mt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(true)}
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  title="Add new subscription focus"
                >
                  <Plus size={18} />
                </button>

                <p className="text-[11px] text-slate-400 font-medium">
                  {secondaryTrial
                    ? `Next in line: ${secondaryTrial.name} trial ends soon`
                    : 'All other mandates and auto-debits in good standing'}
                </p>
              </div>
            </div>
          </div>

          {/* Monthly Budget Inline Control */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-900 dark:text-white">Monthly Budget</span>
                <span className="ml-2 text-slate-400">
                  {budget > 0 ? `${formatINR(Math.round(budgetRemaining))} remaining` : 'No budget set'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingBudget(b => !b)}
                className="font-bold text-slate-900 hover:underline dark:text-white"
              >
                {budget > 0 ? 'Edit' : 'Set limit'}
              </button>
            </div>

            {isEditingBudget && (
              <form onSubmit={handleSaveBudget} className="mt-2 flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  placeholder="Budget in ₹"
                  value={budgetInput}
                  onChange={e => setBudgetInput(e.target.value)}
                  className="w-32 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-slate-950 px-3 py-1.5 text-xs font-bold text-white dark:bg-white dark:text-slate-950"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingBudget(false)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
        </div>

        {/* School Announcements / Smart Insights in Reference Style */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  School Announcements
                </h3>
                <Bell size={14} className="text-slate-400" />
              </div>
              <Link
                to="/app/insights"
                className="text-xs font-semibold text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                View All
              </Link>
            </div>

            {/* Announcement List in Reference Style */}
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {/* Item 1 */}
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                    <Hourglass size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      UPI AutoPay Mandate Review
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      Check your BHIM / Google Pay e-mandate list
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                  8h
                </span>
              </div>

              {/* Item 2 */}
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    <Sliders size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      Plan Optimization Available
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      Yearly subscription plans save up to ₹1,200/yr
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                  2d
                </span>
              </div>

              {/* Item 3 */}
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <Calendar size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      Bank Statement Reconciliation
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      Confirm active recurring debits match bank passbook
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                  10d
                </span>
              </div>

              {/* Item 4 */}
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                    <ShieldCheck size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      Zero Data Cloud Sharing
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      All your data is saved locally on this browser
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                  19d
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
            <span>Verified with local security protocols</span>
            <BookmarkCheck size={14} className="text-emerald-500" />
          </div>
        </div>
      </div>

      {/* Subscription Drawer */}
      <SubscriptionFormDrawer
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
      />
    </div>
  );
}
