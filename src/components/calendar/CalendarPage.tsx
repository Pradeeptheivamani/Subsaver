import { useState, useMemo } from 'react';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/formatCurrency';
import {
  getRenewalsForMonth,
  toLocalDateString,
  todayString,
  daysUntil,
  daysUntilLabel,
  parseLocalDate,
} from '../../utils/dates';
import { buildEvent, generateIcs, downloadIcsFile } from '../../utils/ics';
import { loadLeadTime } from '../../utils/storage';
import LetterAvatar from '../ui/LetterAvatar';
import Badge from '../ui/Badge';
import SubscriptionDetailsDrawer from '../subscriptions/SubscriptionDetailsDrawer';
import SubscriptionFormDrawer from '../subscriptions/SubscriptionFormDrawer';
import type { Subscription } from '../../types';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  CalendarDays,
  CreditCard,
  Clock,
  Flame,
  ShieldAlert,
  CheckCircle2,
  Plus,
  Search,
  LayoutGrid,
  List,
  Sparkles,
  Download,
  Coffee,
  Edit2,
  Eye,
  X,
  FileDown,
} from 'lucide-react';

const CATEGORY_TABS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'OTT', label: 'OTT' },
  { id: 'Music', label: 'Music' },
  { id: 'Cloud', label: 'Cloud' },
  { id: 'Gym', label: 'Gym' },
  { id: 'Education', label: 'Education' },
  { id: 'Other', label: 'Other' },
];

function getCategoryColor(category: string) {
  switch (category) {
    case 'OTT':
      return {
        bg: 'bg-purple-50 dark:bg-purple-950/40',
        text: 'text-purple-700 dark:text-purple-300',
        border: 'border-purple-200/80 dark:border-purple-800/60',
        dot: 'bg-purple-500',
        bar: 'bg-purple-500',
      };
    case 'Music':
      return {
        bg: 'bg-emerald-50 dark:bg-emerald-950/40',
        text: 'text-emerald-700 dark:text-emerald-300',
        border: 'border-emerald-200/80 dark:border-emerald-800/60',
        dot: 'bg-emerald-500',
        bar: 'bg-emerald-500',
      };
    case 'Cloud':
      return {
        bg: 'bg-sky-50 dark:bg-sky-950/40',
        text: 'text-sky-700 dark:text-sky-300',
        border: 'border-sky-200/80 dark:border-sky-800/60',
        dot: 'bg-sky-500',
        bar: 'bg-sky-500',
      };
    case 'Gym':
      return {
        bg: 'bg-orange-50 dark:bg-orange-950/40',
        text: 'text-orange-700 dark:text-orange-300',
        border: 'border-orange-200/80 dark:border-orange-800/60',
        dot: 'bg-orange-500',
        bar: 'bg-orange-500',
      };
    case 'Education':
      return {
        bg: 'bg-blue-50 dark:bg-blue-950/40',
        text: 'text-blue-700 dark:text-blue-300',
        border: 'border-blue-200/80 dark:border-blue-800/60',
        dot: 'bg-blue-500',
        bar: 'bg-blue-500',
      };
    default:
      return {
        bg: 'bg-slate-100 dark:bg-slate-800/60',
        text: 'text-slate-700 dark:text-slate-300',
        border: 'border-slate-200/80 dark:border-slate-700/60',
        dot: 'bg-slate-400',
        bar: 'bg-slate-400',
      };
  }
}

export default function CalendarPage() {
  const { subs, dispatch } = useSubscriptions();
  const { addToast } = useToast();

  const today = new Date();
  const todayStr = todayString();

  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth()); // 0-11
  const [selectedDateStr, setSelectedDateStr] = useState<string>(todayStr);

  // View Mode: 'grid' or 'timeline'
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('grid');

  // Filters & Search
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Drawers
  const [selectedDetailSub, setSelectedDetailSub] = useState<Subscription | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formInitialDate, setFormInitialDate] = useState<string | undefined>(undefined);

  // Calculate full month renewal map
  const rawRenewalsMap = useMemo(() => {
    return getRenewalsForMonth(subs, currentYear, currentMonth);
  }, [subs, currentYear, currentMonth]);

  // Category counts in current month
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    for (const [, daySubs] of rawRenewalsMap.entries()) {
      for (const s of daySubs) {
        counts.all = (counts.all || 0) + 1;
        counts[s.category] = (counts[s.category] || 0) + 1;
      }
    }
    return counts;
  }, [rawRenewalsMap]);

  // Filtered renewals map
  const renewalsMap = useMemo(() => {
    const map = new Map<string, Subscription[]>();
    for (const [dateStr, daySubs] of rawRenewalsMap.entries()) {
      const filtered = daySubs.filter(s => {
        const matchesCategory = categoryFilter === 'all' || s.category === categoryFilter;
        const matchesSearch =
          !searchQuery ||
          s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.category.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
      });
      if (filtered.length > 0) {
        map.set(dateStr, filtered);
      }
    }
    return map;
  }, [rawRenewalsMap, categoryFilter, searchQuery]);

  // Month Statistics
  const { monthTotal, monthCount, peakDay, peakAmount, categorySpendBreakdown, trialsEndingCount } =
    useMemo(() => {
      let total = 0;
      let count = 0;
      let maxDay = '';
      let maxAmt = 0;
      const catMap: Record<string, number> = {};
      const trialSubIds = new Set<string>();

      for (const [dateStr, daySubs] of rawRenewalsMap.entries()) {
        let dayTotal = 0;
        for (const s of daySubs) {
          total += s.amount;
          count += 1;
          dayTotal += s.amount;
          catMap[s.category] = (catMap[s.category] || 0) + s.amount;

          if (s.isFreeTrial) {
            trialSubIds.add(s.id);
          }
        }
        if (dayTotal > maxAmt) {
          maxAmt = dayTotal;
          maxDay = dateStr;
        }
      }

      const breakdown = Object.entries(catMap)
        .map(([category, amount]) => ({
          category,
          amount,
          percentage: total > 0 ? Math.round((amount / total) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

      return {
        monthTotal: total,
        monthCount: count,
        peakDay: maxDay,
        peakAmount: maxAmt,
        categorySpendBreakdown: breakdown,
        trialsEndingCount: trialSubIds.size,
      };
    }, [rawRenewalsMap]);

  // Next upcoming renewal from today
  const nextRenewalUpcoming = useMemo(() => {
    if (subs.length === 0) return null;
    const future = subs
      .filter(s => daysUntil(s.nextRenewal) >= 0)
      .sort((a, b) => daysUntil(a.nextRenewal) - daysUntil(b.nextRenewal));
    return future[0] ?? null;
  }, [subs]);

  // Upcoming in next 14 days for radar
  const upcomingTwoWeeks = useMemo(() => {
    return subs
      .filter(s => {
        const d = daysUntil(s.nextRenewal);
        return d >= 0 && d <= 14;
      })
      .sort((a, b) => daysUntil(a.nextRenewal) - daysUntil(b.nextRenewal))
      .slice(0, 4);
  }, [subs]);

  // Navigation handlers
  const changeMonth = (newYear: number, newMonth: number) => {
    setCurrentYear(newYear);
    setCurrentMonth(newMonth);
    const now = new Date();
    if (now.getFullYear() === newYear && now.getMonth() === newMonth) {
      setSelectedDateStr(todayString());
    } else {
      setSelectedDateStr(`${newYear}-${String(newMonth + 1).padStart(2, '0')}-01`);
    }
  };

  const prevMonth = () => {
    if (currentMonth === 0) {
      changeMonth(currentYear - 1, 11);
    } else {
      changeMonth(currentYear, currentMonth - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      changeMonth(currentYear + 1, 0);
    } else {
      changeMonth(currentYear, currentMonth + 1);
    }
  };

  const goToToday = () => {
    const now = new Date();
    changeMonth(now.getFullYear(), now.getMonth());
    setSelectedDateStr(todayString());
  };

  const monthName = new Date(currentYear, currentMonth, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const isCurrentViewingMonthToday =
    currentYear === today.getFullYear() && currentMonth === today.getMonth();

  // Export full month to .ics
  const handleExportMonth = () => {
    const events: string[] = [];
    const leadDays = loadLeadTime();

    for (const [dateStr, daySubs] of renewalsMap.entries()) {
      for (const s of daySubs) {
        events.push(buildEvent(s, dateStr, leadDays));
      }
    }

    if (events.length === 0) {
      addToast('No renewal events found to export for this month.');
      return;
    }

    const icsContent = generateIcs(events);
    const cleanMonth = monthName.replace(/\s+/g, '_');
    const filename = `SubSaver_Schedule_${cleanMonth}.ics`;
    downloadIcsFile(filename, icsContent);
    addToast(`Exported ${events.length} renewal events to ${filename}`);
  };

  // Export single subscription renewal to .ics
  const handleExportSingle = (sub: Subscription, dateStr: string) => {
    const leadDays = loadLeadTime();
    const event = buildEvent(sub, dateStr, leadDays);
    const icsContent = generateIcs([event]);
    const filename = `${sub.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${dateStr}.ics`;
    downloadIcsFile(filename, icsContent);
    addToast(`Downloaded iCal reminder for ${sub.name}`);
  };

  // Build calendar grid days
  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
  const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

  const calendarCells: Array<{
    dayNumber: number;
    dateStr: string;
    isCurrentMonth: boolean;
    isWeekend: boolean;
  }> = [];

  // Previous month trailing days
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevM = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevY = currentMonth === 0 ? currentYear - 1 : currentYear;
    const dateObj = new Date(prevY, prevM, d, 12, 0, 0);
    calendarCells.push({
      dayNumber: d,
      dateStr: toLocalDateString(dateObj),
      isCurrentMonth: false,
      isWeekend: dateObj.getDay() === 0 || dateObj.getDay() === 6,
    });
  }

  // Current month days
  for (let d = 1; d <= daysInCurrentMonth; d++) {
    const dateObj = new Date(currentYear, currentMonth, d, 12, 0, 0);
    calendarCells.push({
      dayNumber: d,
      dateStr: toLocalDateString(dateObj),
      isCurrentMonth: true,
      isWeekend: dateObj.getDay() === 0 || dateObj.getDay() === 6,
    });
  }

  // Next month leading days to complete grid
  const remaining = 7 - (calendarCells.length % 7);
  if (remaining < 7) {
    for (let d = 1; d <= remaining; d++) {
      const nextM = currentMonth === 11 ? 0 : currentMonth + 1;
      const nextY = currentMonth === 11 ? currentYear + 1 : currentYear;
      const dateObj = new Date(nextY, nextM, d, 12, 0, 0);
      calendarCells.push({
        dayNumber: d,
        dateStr: toLocalDateString(dateObj),
        isCurrentMonth: false,
        isWeekend: dateObj.getDay() === 0 || dateObj.getDay() === 6,
      });
    }
  }

  // Selected Day subscriptions and totals
  const selectedSubs = renewalsMap.get(selectedDateStr) ?? [];
  const selectedDayTotal = selectedSubs.reduce((acc, s) => acc + s.amount, 0);
  const selectedDateDiff = daysUntil(selectedDateStr);

  const selectedDateObj = parseLocalDate(selectedDateStr);
  const selectedDateFormatted = selectedDateObj.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Timeline entries sorted chronologically
  const timelineEntries = useMemo(() => {
    const entries: Array<{
      dateStr: string;
      subs: Subscription[];
      dayTotal: number;
      daysDiff: number;
    }> = [];

    const sortedDates = Array.from(renewalsMap.keys()).sort();
    for (const d of sortedDates) {
      const daySubs = renewalsMap.get(d) ?? [];
      if (daySubs.length > 0) {
        const sum = daySubs.reduce((acc, s) => acc + s.amount, 0);
        entries.push({
          dateStr: d,
          subs: daySubs,
          dayTotal: sum,
          daysDiff: daysUntil(d),
        });
      }
    }
    return entries;
  }, [renewalsMap]);

  return (
    <div className="space-y-6">
      {/* ── Top Header & Actions ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/50">
              <Sparkles size={12} className="text-indigo-500" />
              AutoPay Radar
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {monthCount} debits this month
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Renewal Schedule
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Interactive renewal calendar, cash flow timeline, and automated debit alerts.
          </p>
        </div>

        {/* View Switcher & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-slate-950 text-white shadow-xs dark:bg-white dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <LayoutGrid size={14} />
              <span>Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'timeline'
                  ? 'bg-slate-950 text-white shadow-xs dark:bg-white dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <List size={14} />
              <span>Timeline</span>
            </button>
          </div>

          {/* Export to .ics */}
          <button
            type="button"
            onClick={handleExportMonth}
            title="Download full month schedule to Google / Apple Calendar"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Export</span> iCal
          </button>

          {/* Add Subscription Button */}
          <button
            type="button"
            onClick={() => {
              setFormInitialDate(selectedDateStr);
              setEditingSub(null);
              setIsFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-500 active:scale-98"
          >
            <Plus size={15} />
            <span>Add Renewal</span>
          </button>
        </div>
      </div>

      {/* ── Metric / Insight Cards (4 Highlights) ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Metric 1: Month Spend */}
        <div className="relative overflow-hidden rounded-2xl border border-indigo-200/80 bg-linear-to-br from-indigo-50/70 via-white to-purple-50/40 p-4 shadow-2xs dark:border-indigo-900/50 dark:bg-linear-to-br dark:from-indigo-950/40 dark:via-slate-900 dark:to-purple-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {monthName} Charges
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-2xs">
              <CreditCard size={15} />
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
            {formatINR(monthTotal)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
            {monthCount} scheduled {monthCount === 1 ? 'charge' : 'charges'}
          </p>
        </div>

        {/* Metric 2: Next Upcoming */}
        <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-linear-to-br from-emerald-50/70 via-white to-teal-50/40 p-4 shadow-2xs dark:border-emerald-900/50 dark:bg-linear-to-br dark:from-emerald-950/40 dark:via-slate-900 dark:to-teal-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Next Debit
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-2xs">
              <Clock size={15} />
            </div>
          </div>
          {nextRenewalUpcoming ? (
            <>
              <p className="mt-2 truncate text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                {nextRenewalUpcoming.name}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <span>{formatINR(nextRenewalUpcoming.amount)}</span>
                <span>•</span>
                <span className="capitalize">{daysUntilLabel(nextRenewalUpcoming.nextRenewal)}</span>
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 text-base font-bold text-slate-900 dark:text-white">None pending</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">All up to date</p>
            </>
          )}
        </div>

        {/* Metric 3: Peak Day */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-linear-to-br from-amber-50/70 via-white to-orange-50/40 p-4 shadow-2xs dark:border-amber-900/50 dark:bg-linear-to-br dark:from-amber-950/40 dark:via-slate-900 dark:to-orange-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Peak Outflow Day
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-600 text-white shadow-2xs">
              <Flame size={15} />
            </div>
          </div>
          {peakDay && peakAmount > 0 ? (
            <>
              <p className="mt-2 text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
                {formatINR(peakAmount)}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-amber-700 dark:text-amber-300">
                On{' '}
                {new Date(peakDay + 'T12:00:00').toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-base font-bold text-slate-900 dark:text-white">No charges</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Zero debit month</p>
            </>
          )}
        </div>

        {/* Metric 4: Trial Radar & Safety */}
        <div className="relative overflow-hidden rounded-2xl border border-sky-200/80 bg-linear-to-br from-sky-50/70 via-white to-blue-50/40 p-4 shadow-2xs dark:border-sky-900/50 dark:bg-linear-to-br dark:from-sky-950/40 dark:via-slate-900 dark:to-blue-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Trial Alerts
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white shadow-2xs">
              {trialsEndingCount > 0 ? <ShieldAlert size={15} /> : <CheckCircle2 size={15} />}
            </div>
          </div>
          <p className="mt-2 text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
            {trialsEndingCount > 0 ? `${trialsEndingCount} Active` : '0 Trials'}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
            {trialsEndingCount > 0
              ? 'Review before auto-convert'
              : 'No surprise charges expected'}
          </p>
        </div>
      </div>

      {/* ── Calendar Controls & Filters Bar ── */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 shadow-2xs md:flex-row md:items-center md:justify-between">
        {/* Month Navigator */}
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="flex items-center gap-2 px-2">
              <CalendarIcon size={16} className="text-indigo-600 dark:text-indigo-400" />
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                {monthName}
              </span>
            </div>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <button
            type="button"
            onClick={goToToday}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              isCurrentViewingMonthToday
                ? 'border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            Today
          </button>
        </div>

        {/* Right side: Search & Category Chips */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {/* Quick Search in Calendar */}
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search month's renewals..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-8 pr-7 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-hidden dark:border-slate-800 dark:bg-slate-950 dark:text-white sm:w-52"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {CATEGORY_TABS.map(tab => {
              const count = categoryCounts[tab.id] || 0;
              const isSelected = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-slate-950 text-white shadow-2xs dark:bg-white dark:text-slate-950'
                      : 'border border-slate-200/80 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  {count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Main Layout: Calendar / Timeline + Day Inspector ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column (8 cols): Main Month Calendar or Timeline View */}
        <div className="space-y-4 lg:col-span-8">
          {viewMode === 'grid' ? (
            /* Month Calendar Grid Card */
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
              {/* Day of week headers */}
              <div className="mb-2 grid grid-cols-7 gap-1 sm:gap-2 text-center text-xs font-bold text-slate-400 dark:text-slate-500">
                <div className="text-rose-500/80 dark:text-rose-400/80">Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div className="text-indigo-500/80 dark:text-indigo-400/80">Sat</div>
              </div>

              {/* Day Cells Grid */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {calendarCells.map(cell => {
                  const daySubs = renewalsMap.get(cell.dateStr) ?? [];
                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === selectedDateStr;
                  const dayTotal = daySubs.reduce((acc, s) => acc + s.amount, 0);

                  // Heat bar color for visual density
                  let heatBarColor = 'bg-emerald-400';
                  if (dayTotal > 1500) {
                    heatBarColor = 'bg-rose-500';
                  } else if (dayTotal > 500) {
                    heatBarColor = 'bg-indigo-500';
                  }

                  return (
                    <button
                      type="button"
                      key={cell.dateStr}
                      onClick={() => setSelectedDateStr(cell.dateStr)}
                      className={`group relative flex min-h-[82px] flex-col justify-between rounded-xl p-1.5 text-left transition-all sm:min-h-[105px] sm:p-2 ${
                        isSelected
                          ? 'border-2 border-indigo-600 bg-indigo-50/60 shadow-xs dark:border-indigo-400 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                          : isToday
                          ? 'border border-indigo-300 bg-indigo-50/30 hover:border-indigo-400 dark:border-indigo-800/80 dark:bg-indigo-950/20'
                          : cell.isCurrentMonth
                          ? 'border border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-xs dark:border-slate-800/90 dark:bg-slate-900 dark:hover:border-slate-700'
                          : 'border border-slate-100/70 bg-slate-50/50 text-slate-300 dark:border-slate-800/40 dark:bg-slate-950/40 dark:text-slate-600'
                      }`}
                    >
                      {/* Cell Header: Day Number + Day Spend */}
                      <div className="flex items-center justify-between">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition ${
                            isToday
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : isSelected
                              ? 'bg-indigo-600/10 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-300'
                              : cell.isCurrentMonth
                              ? 'text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                              : 'text-slate-400 dark:text-slate-600'
                          }`}
                        >
                          {cell.dayNumber}
                        </span>

                        {daySubs.length > 0 && (
                          <span className="rounded-md bg-indigo-50 px-1 py-0.5 text-[10px] font-black text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
                            {formatINR(dayTotal)}
                          </span>
                        )}
                      </div>

                      {/* Cell Content: Renewal Chips */}
                      <div className="my-1 flex flex-1 flex-col gap-1 overflow-hidden">
                        {daySubs.slice(0, 2).map(s => {
                          const catColor = getCategoryColor(s.category);
                          return (
                            <div
                              key={s.id}
                              onClick={e => {
                                e.stopPropagation();
                                setSelectedDateStr(cell.dateStr);
                                setSelectedDetailSub(s);
                                setIsDetailOpen(true);
                              }}
                              title={`${s.name} - ${formatINR(s.amount)} (${s.category})`}
                              className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition hover:scale-102 ${catColor.bg} ${catColor.text} ${catColor.border}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${catColor.dot}`}
                              />
                              <span className="truncate">{s.name}</span>
                              <span className="ml-auto hidden text-[9px] opacity-75 sm:inline font-bold">
                                {formatINR(s.amount)}
                              </span>
                            </div>
                          );
                        })}

                        {daySubs.length > 2 && (
                          <span className="self-start rounded-sm bg-slate-100 px-1 py-0.2 text-[9px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            +{daySubs.length - 2} more
                          </span>
                        )}
                      </div>

                      {/* Spend Intensity Bottom Bar */}
                      {daySubs.length > 0 && (
                        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div className={`h-full ${heatBarColor}`} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Timeline / Agenda View */
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Chronological Renewal Timeline
                </h3>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {timelineEntries.length} active billing {timelineEntries.length === 1 ? 'date' : 'dates'}
                </span>
              </div>

              {timelineEntries.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                    <CalendarDays size={24} />
                  </div>
                  <h4 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                    No Scheduled Renewals
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    No recurring debits found matching your selected filters for {monthName}.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {timelineEntries.map(entry => {
                    const dateObj = parseLocalDate(entry.dateStr);
                    const formattedDate = dateObj.toLocaleDateString('en-IN', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    });
                    const isToday = entry.daysDiff === 0;

                    return (
                      <div
                        key={entry.dateStr}
                        className="relative flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 transition hover:border-slate-200 dark:border-slate-800/80 dark:bg-slate-900/50 sm:flex-row sm:items-start"
                      >
                        {/* Date Pillar */}
                        <div className="flex items-center gap-3 sm:w-40 sm:flex-col sm:items-start sm:gap-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-8 w-8 items-center justify-center rounded-xl text-sm font-black ${
                                isToday
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                              }`}
                            >
                              {dateObj.getDate()}
                            </span>
                            <div className="sm:hidden">
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                {formattedDate}
                              </p>
                            </div>
                          </div>

                          <div className="hidden sm:block">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">
                              {formattedDate}
                            </p>
                          </div>

                          {/* Relative Tag */}
                          {isToday ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Today
                            </span>
                          ) : entry.daysDiff === 1 ? (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                              Tomorrow
                            </span>
                          ) : entry.daysDiff > 1 ? (
                            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                              in {entry.daysDiff} days
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-200/50 px-2 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800/40 dark:text-slate-500">
                              Past
                            </span>
                          )}

                          <div className="mt-1 hidden sm:block text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                            Total: {formatINR(entry.dayTotal)}
                          </div>
                        </div>

                        {/* Subscriptions List */}
                        <div className="flex-1 space-y-2">
                          {entry.subs.map(s => {
                            const cat = getCategoryColor(s.category);
                            return (
                              <div
                                key={s.id}
                                className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-white p-3 shadow-2xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="flex items-center gap-3">
                                  <LetterAvatar name={s.name} logoUrl={s.logoUrl} size="md" />
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-slate-900 dark:text-white">
                                        {s.name}
                                      </span>
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cat.bg} ${cat.text}`}
                                      >
                                        {s.category}
                                      </span>
                                      {s.isFreeTrial && (
                                        <Badge variant="warning">Trial</Badge>
                                      )}
                                    </div>
                                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                      {s.paymentMethod} •{' '}
                                      <span className="capitalize">{s.billingCycle}</span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-3 border-t border-slate-100 pt-2 sm:border-0 sm:pt-0">
                                  <div className="text-right">
                                    <span className="text-base font-black text-slate-900 dark:text-white">
                                      {formatINR(s.amount)}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedDetailSub(s);
                                        setIsDetailOpen(true);
                                      }}
                                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                                      title="Inspect Details"
                                    >
                                      <Eye size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingSub(s);
                                        setIsFormOpen(true);
                                      }}
                                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                                      title="Edit Subscription"
                                    >
                                      <Edit2 size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleExportSingle(s, entry.dateStr)}
                                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                                      title="Download .ics Reminder"
                                    >
                                      <FileDown size={15} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (4 cols): Selected Day Inspector & Upcoming Radar */}
        <div className="space-y-5 lg:col-span-4">
          {/* Card 1: Selected Day Inspector */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            {/* Header: Date + Timing Pill */}
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Selected Date
                </span>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  {selectedDateFormatted}
                </h3>
              </div>

              {selectedDateDiff === 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Today
                </span>
              ) : selectedDateDiff === 1 ? (
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  Tomorrow
                </span>
              ) : selectedDateDiff > 1 ? (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  In {selectedDateDiff} days
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {Math.abs(selectedDateDiff)} days ago
                </span>
              )}
            </div>

            {/* Total Spend on Date */}
            {selectedSubs.length > 0 && (
              <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/50">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Total Auto-Debits:
                </span>
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {formatINR(selectedDayTotal)}
                </span>
              </div>
            )}

            {/* List of Subs or Empty State */}
            <div className="mt-4 space-y-3">
              {selectedSubs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-8 px-4 text-center dark:border-slate-800">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                    <Coffee size={20} />
                  </div>
                  <h4 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                    No Debits on This Day
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Your balance is peaceful. No recurring subscriptions are due on this date.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFormInitialDate(selectedDateStr);
                      setEditingSub(null);
                      setIsFormOpen(true);
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <Plus size={13} />
                    Schedule Renewal Here
                  </button>
                </div>
              ) : (
                selectedSubs.map(s => {
                  const cat = getCategoryColor(s.category);
                  return (
                    <div
                      key={s.id}
                      className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <LetterAvatar name={s.name} logoUrl={s.logoUrl} size="sm" />
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">{s.name}</p>
                            <span
                              className={`inline-block rounded-md px-1.5 py-0.2 text-[10px] font-semibold ${cat.bg} ${cat.text}`}
                            >
                              {s.category}
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="text-base font-black text-slate-900 dark:text-white">
                            {formatINR(s.amount)}
                          </p>
                          <p className="text-[10px] capitalize text-slate-400">{s.billingCycle}</p>
                        </div>
                      </div>

                      {/* Payment method + Free Trial notice */}
                      <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {s.paymentMethod}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDetailSub(s);
                              setIsDetailOpen(true);
                            }}
                            className="rounded px-2 py-1 text-[11px] font-bold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSub(s);
                              setIsFormOpen(true);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                            title="Edit"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportSingle(s, selectedDateStr)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                            title="Export .ics"
                          >
                            <FileDown size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Card 2: Upcoming Radar (Next 14 Days) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-indigo-600 dark:text-indigo-400" />
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Next 14 Days Radar
                </h4>
              </div>
              <span className="text-[11px] font-bold text-slate-400">
                {upcomingTwoWeeks.length} upcoming
              </span>
            </div>

            {upcomingTwoWeeks.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No renewals due in the next 14 days.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {upcomingTwoWeeks.map(sub => {
                  const daysLeft = daysUntil(sub.nextRenewal);
                  const cat = getCategoryColor(sub.category);

                  return (
                    <div
                      key={sub.id}
                      onClick={() => {
                        setSelectedDateStr(sub.nextRenewal);
                        setSelectedDetailSub(sub);
                        setIsDetailOpen(true);
                      }}
                      className="group flex cursor-pointer items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 transition hover:border-indigo-200 hover:bg-indigo-50/30 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-indigo-800"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <LetterAvatar name={sub.name} logoUrl={sub.logoUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${cat.dot}`} />
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                              {sub.name}
                            </p>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {new Date(sub.nextRenewal + 'T12:00:00').toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })} • {sub.category}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-xs font-black text-slate-900 dark:text-white">
                          {formatINR(sub.amount)}
                        </p>
                        <span
                          className={`inline-block rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                            daysLeft === 0
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : daysLeft === 1
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                              : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {daysUntilLabel(sub.nextRenewal)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Card 3: Monthly Category Spend Breakdown */}
          {categorySpendBreakdown.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {monthName} Spend by Category
              </h4>
              <div className="mt-3 space-y-3">
                {categorySpendBreakdown.map(item => {
                  const cat = getCategoryColor(item.category);
                  return (
                    <div key={item.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <div className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full ${cat.dot}`} />
                          <span className="text-slate-700 dark:text-slate-300">{item.category}</span>
                        </div>
                        <span className="text-slate-900 dark:text-white font-bold">
                          {formatINR(item.amount)}{' '}
                          <span className="text-[10px] text-slate-400">({item.percentage}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full ${cat.bar}`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Drawers: Details and Form ── */}
      <SubscriptionDetailsDrawer
        sub={selectedDetailSub}
        open={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedDetailSub(null);
        }}
        onEdit={subToEdit => {
          setIsDetailOpen(false);
          setEditingSub(subToEdit);
          setIsFormOpen(true);
        }}
        onDelete={subToDelete => {
          dispatch({ type: 'delete', payload: subToDelete.id });
          addToast(`Removed ${subToDelete.name}`);
          setIsDetailOpen(false);
          setSelectedDetailSub(null);
        }}
      />

      <SubscriptionFormDrawer
        open={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingSub(null);
          setFormInitialDate(undefined);
        }}
        editingSub={editingSub}
        initialDate={formInitialDate}
      />
    </div>
  );
}
