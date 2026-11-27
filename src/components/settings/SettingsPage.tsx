import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ReminderLeadDays } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';
import {
  loadBudget,
  saveBudget,
  loadLeadTime,
  saveLeadTime,
  clearAllData,
  isNotificationsEnabled,
  setNotificationsEnabled,
} from '../../utils/storage';
import { exportCSV, parseCSV, downloadCsvFile } from '../../utils/csv';
import { buildEvent, generateIcs, downloadIcsFile } from '../../utils/ics';
import {
  Sun,
  Moon,
  Monitor,
  DollarSign,
  Bell,
  Download,
  Upload,
  Calendar,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  User,
  LogOut,
  LogIn,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';

export default function SettingsPage() {
  const navigate = useNavigate();
  const { mode, setMode } = useTheme();
  const { subs, dispatch, refetch } = useSubscriptions();
  const { addToast } = useToast();
  const { user, logout, deleteAccount } = useAuth();

  // Delete account state
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);

  // Budget
  const [budgetVal, setBudgetVal] = useState<string>(() => {
    const b = loadBudget();
    return b > 0 ? String(b) : '';
  });

  // Reminder lead time
  const [leadTime, setLeadTime] = useState<ReminderLeadDays>(loadLeadTime);

  // Notification state
  const [notificationsAllowed, setNotificationsAllowed] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return Notification.permission === 'granted' && isNotificationsEnabled();
  });

  // Import result modal / alert
  const [importSummary, setImportSummary] = useState<{
    count: number;
    skipped: number;
    errors: string[];
  } | null>(null);

  // Confirm clear modal
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(budgetVal);
    if (!isNaN(n) && n >= 0) {
      saveBudget(n);
      addToast('Monthly budget saved');
    }
  };

  const handleLeadTimeChange = (days: ReminderLeadDays) => {
    setLeadTime(days);
    saveLeadTime(days);
    addToast(`Reminder lead time set to ${days} day${days > 1 ? 's' : ''}`);
  };

  const handleToggleNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Browser notifications are not supported in this browser.');
      return;
    }

    if (Notification.permission === 'granted') {
      const next = !notificationsAllowed;
      setNotificationsAllowed(next);
      setNotificationsEnabled(next);
      addToast(next ? 'Notifications enabled' : 'Notifications disabled');
    } else if (Notification.permission !== 'denied') {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        setNotificationsAllowed(true);
        setNotificationsEnabled(true);
        new Notification('SubSaver Reminders Active', {
          body: 'You will receive reminders when subscriptions are due while this app is open.',
        });
        addToast('Notification permission granted');
      } else {
        setNotificationsAllowed(false);
        setNotificationsEnabled(false);
      }
    } else {
      alert('Notifications are blocked by your browser settings. Please enable them in your browser site permissions.');
    }
  };

  const handleExportCSV = () => {
    if (subs.length === 0) {
      addToast('No subscriptions to export');
      return;
    }
    const csvContent = exportCSV(subs);
    downloadCsvFile('subsaver_subscriptions.csv', csvContent);
    addToast('CSV export downloaded');
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async ev => {
      const text = ev.target?.result as string;
      if (!text) return;

      const result = parseCSV(text);
      if (result.valid.length > 0) {
        if (user) {
          try {
            await api.post('/api/subscriptions/bulk', { subscriptions: result.valid });
            await refetch();
            addToast(`Successfully imported ${result.valid.length} subscriptions`);
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Bulk import failed';
            addToast(`Import failed: ${msg}`);
          }
        } else {
          // Fallback guest mode
          dispatch({ type: 'import', payload: [...subs, ...result.valid] });
          addToast(`Successfully imported ${result.valid.length} subscriptions`);
        }
      }
      setImportSummary({
        count: result.valid.length,
        skipped: result.skipped,
        errors: result.errors,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePassword) return;
    setIsDeletingAccount(true);
    setDeleteAccountError(null);
    try {
      await deleteAccount(deletePassword);
      addToast('Your account and subscriptions have been deleted');
      navigate('/');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to delete account. Please verify your password.';
      setDeleteAccountError(msg);
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleExportAllIcs = () => {
    if (subs.length === 0) {
      addToast('No subscriptions to export');
      return;
    }
    const events = subs.map(s => buildEvent(s, s.nextRenewal, leadTime));
    const icsString = generateIcs(events);
    downloadIcsFile('subsaver_all_renewals.ics', icsString);
    addToast('All renewals exported as .ics calendar');
  };

  const handleClearAll = () => {
    clearAllData();
    dispatch({ type: 'clear' });
    setShowClearConfirm(false);
    setBudgetVal('');
    addToast('All application data cleared');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Preferences, budget limits, notifications, data backup and privacy controls.
        </p>
      </div>

      {/* Account Profile Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 font-bold text-white shadow-xs text-base">
              {user ? user.name.charAt(0).toUpperCase() : <User size={20} />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {user ? user.name : 'Guest Account'}
                </h3>
                {user && (
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 capitalize dark:bg-indigo-950 dark:text-indigo-300">
                    {user.provider}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user ? user.email : 'Local offline profile • Sign in to link your account'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  addToast('Logged out successfully');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <LogOut size={14} />
                Log Out
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <LogIn size={14} />
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-500"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Theme Preference */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
          Appearance & Theme
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Select your preferred interface theme mode.
        </p>
        <div className="grid grid-cols-3 gap-2 sm:max-w-md">
          <button
            type="button"
            onClick={() => setMode('light')}
            className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-semibold transition ${
              mode === 'light'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Sun size={16} />
            Light
          </button>
          <button
            type="button"
            onClick={() => setMode('dark')}
            className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-semibold transition ${
              mode === 'dark'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Moon size={16} />
            Dark
          </button>
          <button
            type="button"
            onClick={() => setMode('system')}
            className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-semibold transition ${
              mode === 'system'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Monitor size={16} />
            System
          </button>
        </div>
      </div>

      {/* Monthly Budget */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 mb-1">
          <DollarSign className="text-indigo-600 dark:text-indigo-400" size={18} />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Monthly Subscription Budget
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Set a monthly spending limit to monitor on your dashboard.
        </p>

        <form onSubmit={handleSaveBudget} className="flex items-center gap-3 max-w-sm">
          <input
            type="number"
            min="0"
            placeholder="e.g. 2000"
            value={budgetVal}
            onChange={e => setBudgetVal(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Save Limit
          </button>
        </form>
      </div>

      {/* Reminder Lead Time */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 mb-1">
          <Bell className="text-indigo-600 dark:text-indigo-400" size={18} />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Reminder Lead Time
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Configure how many days in advance .ics calendar alarms trigger before a charge.
        </p>

        <div className="flex flex-wrap gap-2">
          {([1, 2, 3, 7] as ReminderLeadDays[]).map(days => (
            <button
              type="button"
              key={days}
              onClick={() => handleLeadTimeChange(days)}
              className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                leadTime === days
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {days} day{days > 1 ? 's' : ''} before
            </button>
          ))}
        </div>
      </div>

      {/* Optional Browser Notifications */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Browser Notifications
          </h3>
          <button
            type="button"
            onClick={handleToggleNotifications}
            className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
              notificationsAllowed
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {notificationsAllowed ? 'Enabled ✓' : 'Enable Notifications'}
          </button>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          ⚠️ <strong>Note:</strong> Browser notifications only fire while this application is open in a browser tab. Offline push when your browser is closed requires native cloud integrations, which are deliberately excluded to preserve 100% privacy and local-only storage.
        </div>
      </div>

      {/* Data Export & Backup (CSV & .ics) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Data Export & Import
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Export or import your subscriptions in standard CSV or iCalendar format.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
          >
            <Download size={16} />
            Export CSV
          </button>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300">
            <Upload size={16} />
            Import CSV
            <input
              type="file"
              accept=".csv"
              onChange={handleImportCSV}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleExportAllIcs}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
          >
            <Calendar size={16} />
            Export All as .ics
          </button>
        </div>

        {/* Import summary alert */}
        {importSummary && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/30">
            <p className="font-semibold text-indigo-900 dark:text-indigo-200">
              CSV Import Complete: {importSummary.count} valid subscription{importSummary.count === 1 ? '' : 's'} added.
              {importSummary.skipped > 0 && ` (${importSummary.skipped} rows skipped due to invalid data)`}
            </p>
            {importSummary.errors.length > 0 && (
              <ul className="mt-1 list-disc list-inside text-indigo-800 dark:text-indigo-300 text-[11px]">
                {importSummary.errors.slice(0, 3).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
                {importSummary.errors.length > 3 && (
                  <li>...and {importSummary.errors.length - 3} more</li>
                )}
              </ul>
            )}
            <button
              type="button"
              onClick={() => setImportSummary(null)}
              className="mt-2 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 underline"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Danger Zone: Account Deletion (When Authenticated) */}
      {user && (
        <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm dark:border-red-900/50 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-2">
            <Trash2 className="text-red-600 dark:text-red-400" size={18} />
            <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
              Delete Account
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Permanently delete your account, authentication credentials, and all synchronized subscriptions from the database.
          </p>

          {showDeleteAccount ? (
            <form onSubmit={handleDeleteAccount} className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/40">
              <div className="flex items-center gap-2 text-xs font-bold text-red-800 dark:text-red-200">
                <AlertTriangle size={16} />
                <span>Confirm account deletion: please enter your password</span>
              </div>
              <p className="text-[11px] text-red-700 dark:text-red-300">
                This action is permanent and completely irreversible. All your subscriptions will be lost.
              </p>
              <div className="relative max-w-sm">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Lock size={14} />
                </div>
                <input
                  type={showDeletePassword ? 'text' : 'password'}
                  placeholder="Enter your password to confirm"
                  value={deletePassword}
                  onChange={e => setDeletePassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-red-300 bg-white py-2 pl-9 pr-10 text-xs text-slate-900 focus:border-red-500 focus:outline-none dark:border-red-800 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowDeletePassword(!showDeletePassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  {showDeletePassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>

              {deleteAccountError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {deleteAccountError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isDeletingAccount || !deletePassword}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-red-500 disabled:opacity-50"
                >
                  {isDeletingAccount ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Deleting Account...</span>
                    </>
                  ) : (
                    <span>Permanently Delete My Account</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteAccount(false);
                    setDeletePassword('');
                    setDeleteAccountError(null);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowDeleteAccount(true)}
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
            >
              Delete Account
            </button>
          )}
        </div>
      )}

      {/* Danger Zone: Clear Local Data */}
      <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm dark:border-red-900/50 dark:bg-slate-900">
        <div className="flex items-center gap-2 mb-2">
          <Trash2 className="text-red-600 dark:text-red-400" size={18} />
          <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
            Clear Local Device Data
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Permanently clear offline cached data, budget limits, and saved preferences from this browser.
        </p>

        {showClearConfirm ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/40">
            <div className="flex items-center gap-2 text-xs font-bold text-red-800 dark:text-red-200">
              <AlertTriangle size={16} />
              Are you sure? This action cannot be undone.
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
              >
                Yes, Clear Everything
              </button>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
          >
            Clear Local Data
          </button>
        )}
      </div>

      {/* Privacy Note */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/50 flex items-start gap-3">
        <ShieldCheck className="text-emerald-500 shrink-0 mt-0.5" size={20} />
        <div>
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Privacy Guarantee
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            SubSaver operates entirely inside your local browser instance. We never track your activity, send analytics, or transmit your subscription costs across the internet. Your financial data remains strictly in your control.
          </p>
        </div>
      </div>
    </div>
  );
}

