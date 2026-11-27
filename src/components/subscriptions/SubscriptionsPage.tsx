import { useState, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import type { SortKey, StatusFilter, Subscription, ViewMode } from '../../types';
import type { PresetChip } from './SubscriptionFormDrawer';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/formatCurrency';
import { daysUntil, daysUntilLabel, formatDateHuman, getTrialStatus } from '../../utils/dates';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import LetterAvatar from '../ui/LetterAvatar';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import SubscriptionFormDrawer from './SubscriptionFormDrawer';
import SubscriptionDetailsDrawer from './SubscriptionDetailsDrawer';
import ServiceMarquee from './ServiceMarquee';
import SubscriptionFilters from './SubscriptionFilters';
import {
  Plus,
  MoreVertical,
  Clock,
  CreditCard,
  AlertCircle,
  Edit2,
  Trash2,
  BookmarkCheck,
  RotateCcw,
} from 'lucide-react';

export default function SubscriptionsPage() {
  const { subs, loading, error, refetch, dispatch } = useSubscriptions();
  const { addToast } = useToast();

  // Search & Filter & Sort state
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [cycleFilter, setCycleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('nextRenewal');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Drawers state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [detailSub, setDetailSub] = useState<Subscription | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<PresetChip | null>(null);

  // Active action menu popover
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleResetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setCycleFilter('all');
    setStatusFilter('all');
    setMethodFilter('all');
  };

  // Keyboard shortcuts: 'n' opens form drawer, '/' focuses search
  useKeyboardShortcuts({
    onNew: () => {
      setSelectedPreset(null);
      setEditingSub(null);
      setIsFormOpen(true);
    },
    onFocusSearch: () => {
      searchInputRef.current?.focus();
    },
  });

  // Delete with Undo toast
  const handleDelete = (sub: Subscription) => {
    dispatch({ type: 'delete', payload: sub.id });
    addToast({
      message: `${sub.name} deleted`,
      undo: () => dispatch({ type: 'restore', payload: sub }),
    });
    if (detailSub?.id === sub.id) {
      setDetailSub(null);
    }
  };

  // Filtered and Sorted Subscriptions
  const filteredSubs = useMemo(() => {
    return subs
      .filter(s => {
        // Name search
        if (search && !s.name.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        // Category filter
        if (categoryFilter !== 'all' && s.category !== categoryFilter) {
          return false;
        }
        // Payment method filter
        if (methodFilter !== 'all' && s.paymentMethod !== methodFilter) {
          return false;
        }
        // Billing cycle filter
        if (cycleFilter !== 'all' && s.billingCycle !== cycleFilter) {
          return false;
        }
        // Status filter: all | trial | rarelyUsed
        if (statusFilter === 'trial' && !s.isFreeTrial) {
          return false;
        }
        if (statusFilter === 'rarelyUsed' && !s.rarelyUsed) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortKey === 'name') {
          return a.name.localeCompare(b.name);
        }
        if (sortKey === 'priceHighLow') {
          // Compare monthly equivalent
          let valA = a.amount;
          if (a.billingCycle === 'quarterly') valA = a.amount / 3;
          if (a.billingCycle === 'yearly') valA = a.amount / 12;

          let valB = b.amount;
          if (b.billingCycle === 'quarterly') valB = b.amount / 3;
          if (b.billingCycle === 'yearly') valB = b.amount / 12;

          return valB - valA;
        }
        // Default: nextRenewal ascending
        return daysUntil(a.nextRenewal) - daysUntil(b.nextRenewal);
      });
  }, [subs, search, categoryFilter, methodFilter, cycleFilter, statusFilter, sortKey]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400 mb-4 shadow-sm">
          <AlertCircle size={28} />
        </div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          Failed to load subscriptions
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
        <div className="flex items-center justify-between">
          <div className="h-8 w-48 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-10 w-36 rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-14 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-14 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Subscriptions
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage your recurring services, UPI AutoPay mandates, and trial conversions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedPreset(null);
              setEditingSub(null);
              setIsFormOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
          >
            <Plus size={16} />
            Add Subscription
          </button>
        </div>
      </div>

      {/* Popular Indian Services Marquee Animation */}
      <ServiceMarquee
        onSelectPreset={preset => {
          setEditingSub(null);
          setSelectedPreset(preset);
          setIsFormOpen(true);
        }}
        onSelectExisting={sub => {
          setDetailSub(sub);
        }}
      />

      {/* Trials Alert Section if any free trials exist */}
      {statusFilter !== 'rarelyUsed' && (
        (() => {
          const trials = subs.filter(s => s.isFreeTrial);
          if (trials.length === 0) return null;
          return (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="text-amber-600 dark:text-amber-400" size={18} />
                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Active Free Trials ({trials.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {trials.map(t => {
                  const status = t.trialEndDate ? getTrialStatus(t.trialEndDate) : null;
                  return (
                    <div
                      key={t.id}
                      onClick={() => setDetailSub(t)}
                      className="flex cursor-pointer items-center justify-between rounded-xl bg-white p-3 shadow-sm transition hover:shadow dark:bg-slate-900"
                    >
                      <div className="flex items-center gap-2.5">
                        <LetterAvatar name={t.name} logoUrl={t.logoUrl} size="sm" />
                        <div>
                          <p className="font-semibold text-xs text-slate-900 dark:text-white">
                            {t.name}
                          </p>
                          <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                            {status?.label || 'Trial'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {t.conversionAmount > 0 ? formatINR(t.conversionAmount) : formatINR(t.amount)}
                        </p>
                        <p className="text-[10px] text-slate-400">after trial</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()
      )}

      {/* Attractive Search & Filter Control Bar */}
      <SubscriptionFilters
        search={search}
        onSearchChange={setSearch}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        cycleFilter={cycleFilter}
        onCycleFilterChange={setCycleFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        sortKey={sortKey}
        onSortKeyChange={setSortKey}
        methodFilter={methodFilter}
        onMethodFilterChange={setMethodFilter}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalCount={subs.length}
        filteredCount={filteredSubs.length}
        subs={subs}
        searchInputRef={searchInputRef}
        onResetFilters={handleResetFilters}
      />

      {/* Main Subscriptions List / Grid */}
      {filteredSubs.length === 0 ? (
        <EmptyState
          icon={<CreditCard size={40} />}
          title={subs.length === 0 ? 'No subscriptions yet' : 'No matching subscriptions'}
          description={
            subs.length === 0
              ? 'Add your subscriptions to track upcoming charges, trial renewals, and UPI AutoPay debits.'
              : 'Try clearing your filters or search query to see your subscriptions.'
          }
          action={
            subs.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedPreset(null);
                  setEditingSub(null);
                  setIsFormOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
              >
                <Plus size={16} />
                Add your first subscription
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
              >
                <RotateCcw size={16} />
                Clear all filters
              </button>
            )
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSubs.map((sub, idx) => {
            let monthly = sub.amount;
            if (sub.billingCycle === 'quarterly') monthly = sub.amount / 3;
            if (sub.billingCycle === 'yearly') monthly = sub.amount / 12;

            const trial = sub.isFreeTrial && sub.trialEndDate ? getTrialStatus(sub.trialEndDate) : null;

            return (
              <motion.div
                key={sub.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(idx * 0.03, 0.25) }}
                className="group relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  {/* Top: Avatar, Name, Actions Menu */}
                  <div className="flex items-start justify-between">
                    <div
                      className="flex cursor-pointer items-center gap-3"
                      onClick={() => setDetailSub(sub)}
                    >
                      <LetterAvatar name={sub.name} logoUrl={sub.logoUrl} size="md" />
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                          {sub.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {sub.category} • {sub.paymentMethod}
                        </p>
                      </div>
                    </div>

                    {/* Action popover menu */}
                    <div className="relative">
                      <button
                        type="button"
                        aria-label="Subscription actions"
                        onClick={() =>
                          setActiveMenuId(activeMenuId === sub.id ? null : sub.id)
                        }
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <MoreVertical size={16} />
                      </button>

                      {activeMenuId === sub.id && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setActiveMenuId(null)}
                          />
                          <div className="absolute right-0 top-8 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null);
                                setEditingSub(sub);
                                setIsFormOpen(true);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <Edit2 size={14} />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null);
                                dispatch({ type: 'toggleRarelyUsed', payload: sub.id });
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <BookmarkCheck size={14} />
                              {sub.rarelyUsed ? 'Unmark Rarely Used' : 'Mark Rarely Used'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null);
                                handleDelete(sub);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {sub.isFreeTrial && (
                      <Badge variant="warning">{trial?.label || 'Trial Ending'}</Badge>
                    )}
                    {sub.isFreeTrial && (sub.paymentMethod === 'UPI AutoPay' || sub.paymentMethod === 'Credit Card') && (
                      <Badge variant="danger">Auto-charges after trial</Badge>
                    )}
                    {sub.rarelyUsed && (
                      <Badge variant="danger">Rarely Used</Badge>
                    )}
                  </div>
                </div>

                {/* Bottom: Price + Next Renewal Date */}
                <div
                  className="mt-5 cursor-pointer pt-3 border-t border-slate-100 dark:border-slate-800"
                  onClick={() => setDetailSub(sub)}
                >
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-xl font-bold text-slate-900 dark:text-white">
                        {formatINR(sub.amount)}
                      </span>
                      <span className="text-xs text-slate-500">/{sub.billingCycle}</span>
                    </div>
                    {sub.billingCycle !== 'monthly' && (
                      <span className="text-xs text-slate-400">
                        ({formatINR(Math.round(monthly))}/mo)
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      {daysUntilLabel(sub.nextRenewal)}
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {formatDateHuman(sub.nextRenewal)}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {filteredSubs.map((sub, idx) => {
            let monthly = sub.amount;
            if (sub.billingCycle === 'quarterly') monthly = sub.amount / 3;
            if (sub.billingCycle === 'yearly') monthly = sub.amount / 12;

            return (
              <motion.div
                key={sub.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.02, 0.2) }}
                className="flex items-center justify-between p-4 transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div
                  className="flex cursor-pointer items-center gap-3.5 min-w-0"
                  onClick={() => setDetailSub(sub)}
                >
                  <LetterAvatar name={sub.name} logoUrl={sub.logoUrl} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 dark:text-white truncate">
                        {sub.name}
                      </h3>
                      {sub.isFreeTrial && <Badge variant="warning">Trial</Badge>}
                      {sub.rarelyUsed && <Badge variant="danger">Rarely Used</Badge>}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {sub.category} • {sub.paymentMethod} • Due {daysUntilLabel(sub.nextRenewal)} ({formatDateHuman(sub.nextRenewal)})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {formatINR(sub.amount)}
                      <span className="text-xs font-normal text-slate-500">/{sub.billingCycle}</span>
                    </p>
                    {sub.billingCycle !== 'monthly' && (
                      <p className="text-[11px] text-slate-400">
                        {formatINR(Math.round(monthly))}/mo
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${sub.name}`}
                      onClick={() => {
                        setEditingSub(sub);
                        setIsFormOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${sub.name}`}
                      onClick={() => handleDelete(sub)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Subscription Edit / Add Drawer */}
      <SubscriptionFormDrawer
        open={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingSub(null);
          setSelectedPreset(null);
        }}
        editingSub={editingSub}
        initialPreset={selectedPreset}
      />

      {/* Subscription Details Drawer */}
      <SubscriptionDetailsDrawer
        open={Boolean(detailSub)}
        onClose={() => setDetailSub(null)}
        sub={detailSub}
        onEdit={s => {
          setEditingSub(s);
          setIsFormOpen(true);
        }}
        onDelete={handleDelete}
      />
    </div>
  );
}
