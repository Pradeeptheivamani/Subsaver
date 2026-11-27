import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import type { Subscription, SubscriptionDraft } from '../types';
import { type SubscriptionsRepo, defaultSubscriptionsRepo } from '../data/subscriptionsRepo';
import { useAuth } from '../auth/AuthContext';
import { useToast } from './ToastContext';

export type Action =
  | { type: 'add'; payload: SubscriptionDraft | Subscription }
  | { type: 'update'; payload: Subscription }
  | { type: 'delete'; payload: string }
  | { type: 'restore'; payload: Subscription }
  | { type: 'toggleRarelyUsed'; payload: string }
  | { type: 'import'; payload: Subscription[] }
  | { type: 'clear' }
  | { type: '_hydrate'; payload: Subscription[] };

export interface SubscriptionsContextValue {
  subs: Subscription[];
  loading: boolean;
  error: Error | null;
  hydrated: boolean;
  dispatch: (action: Action) => void;
  refetch: () => Promise<void>;
  repo: SubscriptionsRepo;
}

const SubscriptionsContext = createContext<SubscriptionsContextValue | undefined>(undefined);

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function SubscriptionsProvider({
  children,
  repo = defaultSubscriptionsRepo,
}: {
  children: ReactNode;
  repo?: SubscriptionsRepo;
}) {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(false);

  // Safely access AuthContext if available
  const auth = useAuth();
  const user = auth?.user ?? null;

  // Safely access ToastContext if available
  let toastContext: ReturnType<typeof useToast> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    toastContext = useToast();
  } catch {
    toastContext = null;
  }
  const addToast = toastContext?.addToast;

  const showToast = useCallback(
    (msg: string) => {
      if (addToast) {
        addToast(msg);
      }
    },
    [addToast],
  );

  // Ref to always access current subs synchronously inside async callbacks
  const subsRef = useRef<Subscription[]>(subs);
  subsRef.current = subs;

  // Fetch subscriptions from the repository (API or provided repo)
  const fetchSubscriptions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await repo.list();
      setSubs(data);
      setHydrated(true);
    } catch (err: unknown) {
      const parsedError = err instanceof Error ? err : new Error(String(err));
      setError(parsedError);
      setHydrated(true);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  // Load subscriptions when user logs in, or clear when logged out
  useEffect(() => {
    if (user) {
      void fetchSubscriptions();
    } else {
      // Rule 5: On sign-out clear all in-memory subscription state
      setSubs([]);
      setLoading(false);
      setError(null);
      setHydrated(false);
    }
  }, [user, fetchSubscriptions]);

  // Optimistic dispatch with automatic rollback and error notifications
  const dispatch = useCallback(
    (action: Action) => {
      switch (action.type) {
        case 'add': {
          const draft = action.payload;
          const assignedId =
            'id' in draft && typeof draft.id === 'string' && draft.id.length > 0
              ? draft.id
              : generateId();

          const newSub: Subscription = {
            ...draft,
            id: assignedId,
          };

          // Optimistic update
          setSubs(prev => [...prev, newSub]);

          // Asynchronous persistence
          Promise.resolve(repo.add(newSub))
            .then(savedSub => {
              if (savedSub && savedSub.id) {
                setSubs(prev => prev.map(s => (s.id === assignedId ? savedSub : s)));
              }
            })
            .catch(err => {
              // Rollback
              setSubs(prev => prev.filter(s => s.id !== assignedId));
              showToast('Failed to add subscription. Changes rolled back.');
              console.error('Failed to add subscription', err);
            });
          break;
        }

        case 'update': {
          const updated = action.payload;
          const prevSubs = subsRef.current;
          const original = prevSubs.find(s => s.id === updated.id);

          // Optimistic update
          setSubs(prev => prev.map(s => (s.id === updated.id ? updated : s)));

          // Asynchronous persistence
          Promise.resolve(repo.update(updated)).catch(err => {
            // Rollback to original item
            if (original) {
              setSubs(prev => prev.map(s => (s.id === updated.id ? original : s)));
            }
            showToast('Failed to update subscription. Changes rolled back.');
            console.error('Failed to update subscription', err);
          });
          break;
        }

        case 'delete': {
          const id = action.payload;
          const prevSubs = subsRef.current;
          const deleted = prevSubs.find(s => s.id === id);

          // Optimistic update
          setSubs(prev => prev.filter(s => s.id !== id));

          // Asynchronous persistence
          Promise.resolve(repo.remove(id)).catch(err => {
            // Rollback
            if (deleted) {
              setSubs(prev => [...prev, deleted]);
            }
            showToast('Failed to delete subscription. Changes rolled back.');
            console.error('Failed to delete subscription', err);
          });
          break;
        }

        case 'restore': {
          const restored = action.payload;

          // Optimistic update: re-add to subs
          setSubs(prev => [...prev, restored]);

          // POST to backend with the same client id
          Promise.resolve(repo.add(restored)).catch(err => {
            // Rollback
            setSubs(prev => prev.filter(s => s.id !== restored.id));
            showToast('Failed to restore subscription.');
            console.error('Failed to restore subscription', err);
          });
          break;
        }

        case 'toggleRarelyUsed': {
          const id = action.payload;
          const prevSubs = subsRef.current;
          const target = prevSubs.find(s => s.id === id);
          if (!target) return;

          const updated = { ...target, rarelyUsed: !target.rarelyUsed };

          // Optimistic update
          setSubs(prev => prev.map(s => (s.id === id ? updated : s)));

          // Asynchronous persistence
          Promise.resolve(repo.update(updated)).catch(err => {
            // Rollback
            setSubs(prev => prev.map(s => (s.id === id ? target : s)));
            showToast('Failed to update subscription.');
            console.error('Failed to toggle rarely used', err);
          });
          break;
        }

        case 'import': {
          const imported = action.payload;
          setSubs(imported);
          Promise.resolve(repo.replaceAll(imported)).catch(err => {
            showToast('Failed to save imported subscriptions.');
            console.error('Failed to import subscriptions', err);
          });
          break;
        }

        case 'clear': {
          setSubs([]);
          break;
        }

        case '_hydrate': {
          setSubs(action.payload);
          setHydrated(true);
          break;
        }
      }
    },
    [repo, showToast],
  );

  return (
    <SubscriptionsContext.Provider
      value={{
        subs,
        loading,
        error,
        hydrated,
        dispatch,
        refetch: fetchSubscriptions,
        repo,
      }}
    >
      {children}
    </SubscriptionsContext.Provider>
  );
}

export function useSubscriptions() {
  const ctx = useContext(SubscriptionsContext);
  if (!ctx) throw new Error('useSubscriptions must be used within SubscriptionsProvider');
  return ctx;
}

export function useDeleteWithUndo() {
  const { subs, dispatch } = useSubscriptions();
  return useCallback(
    (id: string) => {
      const sub = subs.find(s => s.id === id);
      if (!sub) return undefined;
      dispatch({ type: 'delete', payload: id });
      return sub;
    },
    [subs, dispatch],
  );
}
