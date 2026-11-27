import type { Subscription, SubscriptionDraft } from '../types';
import { loadSubs, saveSubs } from '../utils/storage';
import { api } from '../api/client';

/**
 * Data-access layer interface for subscription management.
 */
export interface SubscriptionsRepo {
  list(): Promise<Subscription[]> | Subscription[];
  add(sub: SubscriptionDraft | Subscription): Promise<Subscription> | Subscription;
  update(sub: Subscription): Promise<Subscription> | Subscription;
  remove(id: string): Promise<void> | void;
  replaceAll(subs: Subscription[]): Promise<Subscription[]> | Subscription[];
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

/**
 * API Backend implementation of SubscriptionsRepo.
 * Connects directly to the Express server API with credentials.
 */
export class ApiRepo implements SubscriptionsRepo {
  async list(): Promise<Subscription[]> {
    return api.get<Subscription[]>('/api/subscriptions');
  }

  async add(sub: SubscriptionDraft | Subscription): Promise<Subscription> {
    const id = 'id' in sub && typeof sub.id === 'string' && sub.id.length > 0 ? sub.id : crypto.randomUUID();
    return api.post<Subscription>('/api/subscriptions', {
      ...sub,
      id,
    });
  }

  async update(sub: Subscription): Promise<Subscription> {
    return api.put<Subscription>(`/api/subscriptions/${sub.id}`, sub);
  }

  async remove(id: string): Promise<void> {
    await api.delete(`/api/subscriptions/${id}`);
  }

  async replaceAll(subs: Subscription[]): Promise<Subscription[]> {
    if (subs.length === 0) {
      return [];
    }
    await api.post('/api/subscriptions/bulk', { subscriptions: subs });
    return subs;
  }
}

/**
 * LocalStorage implementation of SubscriptionsRepo.
 * Used for offline / guest mode fallback.
 */
export class LocalStorageRepo implements SubscriptionsRepo {
  list(): Promise<Subscription[]> {
    return Promise.resolve(loadSubs());
  }

  add(sub: SubscriptionDraft | Subscription): Promise<Subscription> {
    const current = loadSubs();
    const newSub: Subscription =
      'id' in sub && typeof sub.id === 'string' && sub.id.length > 0
        ? (sub as Subscription)
        : {
            ...sub,
            id: generateId(),
          };
    const updated = [...current, newSub];
    saveSubs(updated);
    return Promise.resolve(newSub);
  }

  update(sub: Subscription): Promise<Subscription> {
    const current = loadSubs();
    const updated = current.map(s => (s.id === sub.id ? sub : s));
    saveSubs(updated);
    return Promise.resolve(sub);
  }

  remove(id: string): Promise<void> {
    const current = loadSubs();
    const updated = current.filter(s => s.id !== id);
    saveSubs(updated);
    return Promise.resolve();
  }

  replaceAll(subs: Subscription[]): Promise<Subscription[]> {
    saveSubs(subs);
    return Promise.resolve(subs);
  }
}

export const defaultApiRepo: SubscriptionsRepo = new ApiRepo();
export const defaultSubscriptionsRepo: SubscriptionsRepo = defaultApiRepo;
