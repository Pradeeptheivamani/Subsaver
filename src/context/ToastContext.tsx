import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

export interface ToastItem {
  id: number;
  message: string;
  undo?: () => void;
}

export type AddToastArg =
  | string
  | {
      message: string;
      undo?: () => void;
    };

interface ToastContextValue {
  addToast: (arg: AddToastArg, maybeUndo?: () => void) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback(
    (arg: AddToastArg, maybeUndo?: () => void) => {
      const id = nextId++;
      let message = '';
      let undo: (() => void) | undefined = undefined;

      if (typeof arg === 'string') {
        message = arg;
        undo = maybeUndo;
      } else {
        message = arg.message;
        undo = arg.undo;
      }

      setToasts(prev => [...prev, { id, message, undo }]);
      setTimeout(() => removeToast(id), 5000);
    },
    [removeToast],
  );

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      {/* Toast container */}
      <div className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-6" role="region" aria-label="Notifications">
        {toasts.map(t => (
          <div
            key={t.id}
            role="status"
            className="flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl ring-1 ring-slate-800 dark:bg-slate-800 dark:ring-slate-700"
          >
            <span>{t.message}</span>
            {t.undo && (
              <button
                type="button"
                onClick={() => {
                  t.undo?.();
                  removeToast(t.id);
                }}
                className="font-semibold text-indigo-400 underline underline-offset-2 hover:text-indigo-300"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Dismiss toast"
              className="ml-auto text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be inside ToastProvider');
  return ctx;
}
