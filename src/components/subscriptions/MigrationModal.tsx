import { useState } from 'react';
import { Database, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

interface Props {
  open: boolean;
  count: number;
  onImport: () => Promise<void>;
  onDismiss: () => void;
  onClearLocal: () => void;
}

export default function MigrationModal({
  open,
  count,
  onImport,
  onDismiss,
  onClearLocal,
}: Props) {
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imported, setImported] = useState(false);

  if (!open) return null;

  const handleImport = async () => {
    setIsImporting(true);
    setError(null);
    try {
      await onImport();
      setImported(true);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to import subscriptions. Please try again.';
      setError(message);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="migration-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={imported ? onDismiss : undefined}
      />

      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 z-10 animate-in fade-in zoom-in-95 duration-150">
        {!imported ? (
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Database size={24} />
            </div>

            <h3
              id="migration-modal-title"
              className="mt-4 text-lg font-bold text-slate-900 dark:text-white"
            >
              Import {count} Subscription{count === 1 ? '' : 's'} into Your Account?
            </h3>

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              We detected {count} subscription{count === 1 ? '' : 's'} saved on this device. Would
              you like to import them into your cloud account so you can access them anywhere?
            </p>

            {error && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                <AlertCircle size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onDismiss}
                disabled={isImporting}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/60 disabled:opacity-50"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={isImporting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <span>Import {count} Subscriptions</span>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle size={24} />
            </div>

            <h3
              id="migration-modal-title"
              className="mt-4 text-lg font-bold text-slate-900 dark:text-white"
            >
              Import Successful!
            </h3>

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Your subscriptions have been safely imported into your account. Would you like to
              remove the local copy from this device?
            </p>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onDismiss}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/60"
              >
                Keep local copy
              </button>
              <button
                type="button"
                onClick={onClearLocal}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-red-500"
              >
                Remove local copy
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

