import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { SortKey, StatusFilter, Subscription, ViewMode } from '../../types';
import {
  Search,
  X,
  RotateCcw,
  LayoutGrid,
  List,
  Layers,
  Sparkles,
  Clock,
  Flame,
  Film,
  Music,
  Cloud,
  Dumbbell,
  GraduationCap,
  Boxes,
  Calendar,
  CalendarRange,
  Zap,
  ArrowUpDown,
  CreditCard,
  SlidersHorizontal,
} from 'lucide-react';

interface CategoryOption {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  accentColor: string;
}

interface CycleOption {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

interface StatusOption {
  id: StatusFilter;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const STATUS_ITEMS: StatusOption[] = [
  { id: 'all', label: 'All Subs', icon: Layers },
  { id: 'trial', label: 'Free Trials', icon: Clock },
  { id: 'rarelyUsed', label: 'Rarely Used', icon: Flame },
];

const CATEGORY_ITEMS: CategoryOption[] = [
  {
    id: 'all',
    label: 'All Categories',
    icon: Sparkles,
    accentColor: 'text-indigo-500 dark:text-indigo-400',
  },
  {
    id: 'OTT',
    label: 'OTT & Streaming',
    icon: Film,
    accentColor: 'text-rose-500 dark:text-rose-400',
  },
  {
    id: 'Music',
    label: 'Music & Audio',
    icon: Music,
    accentColor: 'text-emerald-500 dark:text-emerald-400',
  },
  {
    id: 'Cloud',
    label: 'Cloud & SaaS',
    icon: Cloud,
    accentColor: 'text-sky-500 dark:text-sky-400',
  },
  {
    id: 'Gym',
    label: 'Health & Gym',
    icon: Dumbbell,
    accentColor: 'text-amber-500 dark:text-amber-400',
  },
  {
    id: 'Education',
    label: 'Education',
    icon: GraduationCap,
    accentColor: 'text-purple-500 dark:text-purple-400',
  },
  {
    id: 'Other',
    label: 'Other',
    icon: Boxes,
    accentColor: 'text-slate-500 dark:text-slate-400',
  },
];

const CYCLE_ITEMS: CycleOption[] = [
  { id: 'all', label: 'All Cycles', icon: CalendarRange },
  { id: 'monthly', label: 'Monthly', icon: Calendar },
  { id: 'quarterly', label: 'Quarterly', icon: Clock },
  { id: 'yearly', label: 'Yearly', icon: Zap },
];

const SORT_ITEMS: { id: SortKey; label: string }[] = [
  { id: 'nextRenewal', label: 'Next Renewal' },
  { id: 'priceHighLow', label: 'Price: High-Low' },
  { id: 'name', label: 'Name (A-Z)' },
];

const SPRING_TRANSITION = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export interface SubscriptionFiltersProps {
  search: string;
  onSearchChange: (val: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (val: string) => void;
  cycleFilter: string;
  onCycleFilterChange: (val: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (val: StatusFilter) => void;
  sortKey: SortKey;
  onSortKeyChange: (val: SortKey) => void;
  methodFilter: string;
  onMethodFilterChange: (val: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (val: ViewMode) => void;
  totalCount: number;
  filteredCount: number;
  subs: Subscription[];
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onResetFilters: () => void;
}

export default function SubscriptionFilters({
  search,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  cycleFilter,
  onCycleFilterChange,
  statusFilter,
  onStatusFilterChange,
  sortKey,
  onSortKeyChange,
  methodFilter,
  onMethodFilterChange,
  viewMode,
  onViewModeChange,
  totalCount,
  filteredCount,
  subs,
  searchInputRef,
  onResetFilters,
}: SubscriptionFiltersProps) {
  // Compute dynamic counts for all filters
  const counts = useMemo(() => {
    const categories: Record<string, number> = { all: subs.length };
    const cycles: Record<string, number> = { all: subs.length };
    let trials = 0;
    let rarelyUsed = 0;

    for (const s of subs) {
      categories[s.category] = (categories[s.category] || 0) + 1;
      cycles[s.billingCycle] = (cycles[s.billingCycle] || 0) + 1;
      if (s.isFreeTrial) trials++;
      if (s.rarelyUsed) rarelyUsed++;
    }

    return {
      categories,
      cycles,
      status: {
        all: subs.length,
        trial: trials,
        rarelyUsed: rarelyUsed,
      },
    };
  }, [subs]);

  // Determine if any filters are active
  const isFiltered = Boolean(
    search.trim() !== '' ||
    categoryFilter !== 'all' ||
    cycleFilter !== 'all' ||
    statusFilter !== 'all' ||
    methodFilter !== 'all'
  );

  const activeFilterCount =
    (search.trim() !== '' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (cycleFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (methodFilter !== 'all' ? 1 : 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-sm backdrop-blur-md transition-all duration-300 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/95 dark:shadow-slate-950/30"
    >
      {/* Decorative ambient background glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-transparent blur-3xl dark:from-indigo-500/15 dark:via-purple-500/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-gradient-to-tr from-cyan-500/10 via-indigo-500/10 to-transparent blur-3xl dark:from-cyan-500/10 dark:via-indigo-500/10"
      />

      <div className="relative z-10 space-y-4">
        {/* ── TOP BAR: Interactive Search + Results Badge + View Mode + Reset ── */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search bar with ambient glow on focus */}
          <div className="group relative flex-1">
            <div
              aria-hidden="true"
              className="absolute -inset-0.5 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-0 blur-xs transition-opacity duration-300 group-focus-within:opacity-40 dark:group-focus-within:opacity-60"
            />
            <div className="relative flex items-center rounded-2xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-2.5 transition-all duration-200 focus-within:border-transparent focus-within:bg-white dark:border-slate-700/80 dark:bg-slate-800/70 dark:focus-within:border-transparent dark:focus-within:bg-slate-800">
              <Search
                size={18}
                className="shrink-0 text-slate-400 transition-colors duration-200 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400"
              />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search subscriptions by name... (Press / to focus)"
                value={search}
                onChange={e => onSearchChange(e.target.value)}
                className="ml-2.5 w-full bg-transparent text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white dark:placeholder-slate-500"
              />

              <div className="flex items-center gap-1.5 pl-2">
                <AnimatePresence>
                  {search && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.7 }}
                      whileHover={{ scale: 1.15 }}
                      whileTap={{ scale: 0.85 }}
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label="Clear search query"
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-600 transition-colors hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600 cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                    </motion.button>
                  )}
                </AnimatePresence>

                <kbd className="hidden sm:inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-400 shadow-2xs dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400">
                  /
                </kbd>
              </div>
            </div>
          </div>

          {/* Right Header Controls: Results Badge + View Mode + Reset */}
          <div className="flex items-center justify-between gap-2.5 sm:justify-end">
            {/* Live Match Counter Badge */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-100/70 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>
                {filteredCount} of {totalCount} {filteredCount === 1 ? 'sub' : 'subs'}
              </span>
            </div>

            {/* Clear Filters Button (When filtered) */}
            <AnimatePresence>
              {isFiltered && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.85, x: 8 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.85, x: 8 }}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-600 transition hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-400 dark:hover:bg-indigo-900/60"
                >
                  <RotateCcw size={12} />
                  <span>Reset ({activeFilterCount})</span>
                </motion.button>
              )}
            </AnimatePresence>

            {/* View Mode Toggle (Grid vs List) with spring sliding indicator */}
            <div className="flex items-center rounded-xl border border-slate-200/90 bg-slate-100/80 p-0.5 dark:border-slate-700/80 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                aria-label="Grid view"
                className={`relative z-10 flex cursor-pointer items-center justify-center rounded-lg p-2 text-xs font-semibold transition-colors ${
                  viewMode === 'grid'
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {viewMode === 'grid' && (
                  <motion.span
                    layoutId="viewModeIndicator"
                    className="absolute inset-0 z-[-1] rounded-lg bg-white shadow-xs dark:bg-slate-900"
                    transition={SPRING_TRANSITION}
                  />
                )}
                <LayoutGrid size={15} />
              </button>

              <button
                type="button"
                onClick={() => onViewModeChange('list')}
                aria-label="List view"
                className={`relative z-10 flex cursor-pointer items-center justify-center rounded-lg p-2 text-xs font-semibold transition-colors ${
                  viewMode === 'list'
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {viewMode === 'list' && (
                  <motion.span
                    layoutId="viewModeIndicator"
                    className="absolute inset-0 z-[-1] rounded-lg bg-white shadow-xs dark:bg-slate-900"
                    transition={SPRING_TRANSITION}
                  />
                )}
                <List size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* ── SECTION 1: STATUS & SORT CONTROLS ── */}
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          {/* Status Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              <SlidersHorizontal size={12} className="text-indigo-500" />
              Status:
            </span>

            <div className="flex items-center gap-1 rounded-2xl bg-slate-100/80 p-1 dark:bg-slate-800/70">
              {STATUS_ITEMS.map(status => {
                const isSelected = statusFilter === status.id;
                const Icon = status.icon;
                const count = counts.status[status.id] ?? 0;

                return (
                  <motion.button
                    key={status.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onStatusFilterChange(status.id)}
                    className={`relative z-10 flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors duration-200 select-none ${
                      isSelected
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="activeStatusIndicator"
                        className="absolute inset-0 z-[-1] rounded-xl bg-white shadow-xs dark:bg-slate-900"
                        transition={SPRING_TRANSITION}
                      />
                    )}

                    {/* Animated Pulsing Dot for Active Trials */}
                    {status.id === 'trial' && count > 0 && (
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                      </span>
                    )}

                    <Icon
                      size={14}
                      className={
                        status.id === 'trial'
                          ? 'text-amber-500'
                          : status.id === 'rarelyUsed'
                          ? 'text-rose-500'
                          : isSelected
                          ? 'text-indigo-500'
                          : 'text-slate-400'
                      }
                    />

                    <span>{status.label}</span>

                    {/* Count Pill */}
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold transition-colors ${
                        isSelected
                          ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                          : 'bg-white/60 text-slate-400 dark:bg-slate-700/60 dark:text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Sort Controls */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              <ArrowUpDown size={12} className="text-indigo-500" />
              Sort:
            </span>

            <div className="flex items-center gap-1 rounded-2xl bg-slate-100/80 p-1 dark:bg-slate-800/70">
              {SORT_ITEMS.map(item => {
                const isSelected = sortKey === item.id;
                return (
                  <motion.button
                    key={item.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onSortKeyChange(item.id)}
                    className={`relative z-10 cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors duration-200 select-none ${
                      isSelected
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="activeSortIndicator"
                        className="absolute inset-0 z-[-1] rounded-xl bg-white shadow-xs dark:bg-slate-900"
                        transition={SPRING_TRANSITION}
                      />
                    )}
                    <span>{item.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── SECTION 2: ATTRACTIVE CATEGORY CHIPS WITH ANIMATED SLIDING INDICATOR ── */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <Sparkles size={12} className="text-purple-500" />
              Category:
            </span>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => onCategoryFilterChange('all')}
                className="cursor-pointer text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Show all categories
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {CATEGORY_ITEMS.map(cat => {
              const isSelected = categoryFilter === cat.id;
              const Icon = cat.icon;
              const count = counts.categories[cat.id] ?? 0;

              return (
                <motion.button
                  key={cat.id}
                  whileHover={{ scale: 1.03, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => onCategoryFilterChange(cat.id)}
                  className={`group relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-semibold select-none transition-colors duration-200 ${
                    isSelected
                      ? 'text-indigo-950 dark:text-indigo-100 font-bold'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {/* Sliding animated background for active category */}
                  {isSelected && (
                    <motion.span
                      layoutId="activeCategoryIndicator"
                      className="absolute inset-0 z-[-1] rounded-2xl border border-indigo-400/40 bg-gradient-to-r from-indigo-50 via-purple-50 to-indigo-50/80 shadow-xs dark:border-indigo-400/30 dark:from-indigo-950/70 dark:via-purple-950/70 dark:to-indigo-950/70"
                      transition={SPRING_TRANSITION}
                    />
                  )}
                  {!isSelected && (
                    <span className="absolute inset-0 z-[-2] rounded-2xl border border-slate-200/60 bg-slate-50/60 transition-colors group-hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40 dark:group-hover:border-slate-700" />
                  )}

                  <Icon
                    size={14}
                    className={`transition-colors ${
                      isSelected
                        ? cat.accentColor
                        : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'
                    }`}
                  />
                  <span>{cat.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold transition-colors ${
                      isSelected
                        ? 'bg-indigo-200/70 text-indigo-900 dark:bg-indigo-900/80 dark:text-indigo-200'
                        : 'bg-slate-200/60 text-slate-500 dark:bg-slate-700/60 dark:text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* ── SECTION 3: BILLING CYCLES & PAYMENT METHOD ── */}
        <div className="flex flex-col gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80 sm:flex-row sm:items-center sm:justify-between">
          {/* Billing Cycle Pills with sliding spring animation */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              <Calendar size={12} className="text-emerald-500" />
              Cycle:
            </span>

            <div className="flex items-center gap-1 rounded-2xl bg-slate-100/80 p-1 dark:bg-slate-800/70">
              {CYCLE_ITEMS.map(cyc => {
                const isSelected = cycleFilter === cyc.id;
                const Icon = cyc.icon;
                const count = counts.cycles[cyc.id] ?? 0;

                return (
                  <motion.button
                    key={cyc.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onCycleFilterChange(cyc.id)}
                    className={`relative z-10 flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors duration-200 select-none ${
                      isSelected
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="activeCycleIndicator"
                        className="absolute inset-0 z-[-1] rounded-xl bg-white shadow-xs dark:bg-slate-900"
                        transition={SPRING_TRANSITION}
                      />
                    )}
                    <Icon
                      size={13}
                      className={isSelected ? 'text-emerald-500' : 'text-slate-400'}
                    />
                    <span>{cyc.label}</span>
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold transition-colors ${
                        isSelected
                          ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                          : 'bg-white/60 text-slate-400 dark:bg-slate-700/60 dark:text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Payment Method Filter */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              <CreditCard size={12} className="text-sky-500" />
              Payment:
            </span>
            <div className="relative">
              <select
                value={methodFilter}
                onChange={e => onMethodFilterChange(e.target.value)}
                className="cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white py-1.5 pl-3 pr-8 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">All Methods</option>
                <option value="UPI AutoPay">UPI AutoPay</option>
                <option value="Credit Card">Credit Card</option>
                <option value="Debit Card">Debit Card</option>
                <option value="Direct">Direct Debit</option>
              </select>
              <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                <svg
                  className="h-3.5 w-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* ── ACTIVE FILTER SUMMARY CHIPS (Displays when active) ── */}
        <AnimatePresence>
          {isFiltered && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs"
            >
              <span className="text-[11px] font-semibold text-slate-400">Active filters:</span>

              {search && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  Search: "{search}"
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    className="hover:text-indigo-900 dark:hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}

              {statusFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  Status: {statusFilter === 'trial' ? 'Free Trials' : 'Rarely Used'}
                  <button
                    type="button"
                    onClick={() => onStatusFilterChange('all')}
                    className="hover:text-amber-900 dark:hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}

              {categoryFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                  Category: {categoryFilter}
                  <button
                    type="button"
                    onClick={() => onCategoryFilterChange('all')}
                    className="hover:text-purple-900 dark:hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}

              {cycleFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Cycle: {cycleFilter}
                  <button
                    type="button"
                    onClick={() => onCycleFilterChange('all')}
                    className="hover:text-emerald-900 dark:hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}

              {methodFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                  Payment: {methodFilter}
                  <button
                    type="button"
                    onClick={() => onMethodFilterChange('all')}
                    className="hover:text-sky-900 dark:hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}

              <button
                type="button"
                onClick={onResetFilters}
                className="cursor-pointer text-[11px] font-bold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 ml-auto"
              >
                Clear all
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
