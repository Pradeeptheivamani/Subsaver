// ── localStorage helpers with validation ──

import type { ReminderLeadDays, Subscription } from '../types';

const SUBS_KEY = 'subsaver:v1';
const BUDGET_KEY = 'subsaver:budget';
const THEME_KEY = 'subsaver:theme';
const LEAD_TIME_KEY = 'subsaver:lead_time';
const ONBOARDED_KEY = 'subsaver:onboarded';
const NOTIFICATIONS_KEY = 'subsaver:notifications';

// ── Subscription storage ──

function isValidSub(v: unknown): v is Subscription {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o['id'] === 'string' &&
    typeof o['name'] === 'string' &&
    typeof o['amount'] === 'number' &&
    typeof o['billingCycle'] === 'string' &&
    typeof o['nextRenewal'] === 'string'
  );
}

export function loadSubs(): Subscription[] {
  try {
    const raw = localStorage.getItem(SUBS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSub).map(s => {
      const o = s as unknown as Record<string, unknown>;
      return {
        id: s.id,
        name: s.name,
        amount: s.amount,
        billingCycle: s.billingCycle,
        nextRenewal: s.nextRenewal,
        category: (typeof o.category === 'string' ? o.category : 'Other') as Subscription['category'],
        paymentMethod: (typeof o.paymentMethod === 'string' ? o.paymentMethod : 'Direct') as Subscription['paymentMethod'],
        notes: typeof o.notes === 'string' ? o.notes : '',
        rarelyUsed: Boolean(o.rarelyUsed),
        isFreeTrial: Boolean(o.isFreeTrial),
        trialEndDate: typeof o.trialEndDate === 'string' ? o.trialEndDate : '',
        conversionAmount: typeof o.conversionAmount === 'number' ? o.conversionAmount : 0,
        yearlyPlanPrice: typeof o.yearlyPlanPrice === 'number' ? o.yearlyPlanPrice : 0,
        shareCount: typeof o.shareCount === 'number' && o.shareCount >= 1 ? o.shareCount : 1,
        logoUrl: typeof o.logoUrl === 'string' && o.logoUrl.length > 0 ? o.logoUrl : undefined,
      };
    });
  } catch {
    return [];
  }
}

export function saveSubs(subs: Subscription[]): void {
  try {
    localStorage.setItem(SUBS_KEY, JSON.stringify(subs));
  } catch {
    // storage full or unavailable
  }
}

// ── Budget storage ──

export function loadBudget(): number {
  try {
    const v = localStorage.getItem(BUDGET_KEY);
    if (!v) return 0;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveBudget(budget: number): void {
  try {
    localStorage.setItem(BUDGET_KEY, String(budget));
  } catch {
    // ignore
  }
}

// ── Theme storage ──

export type ThemeMode = 'light' | 'dark' | 'system';

export function loadTheme(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
    return 'system';
  } catch {
    return 'system';
  }
}

export function saveTheme(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // ignore
  }
}

// ── Reminder lead time storage (1, 2, 3, 7 days) ──

export function loadLeadTime(): ReminderLeadDays {
  try {
    const v = localStorage.getItem(LEAD_TIME_KEY);
    const n = Number(v);
    if (n === 1 || n === 2 || n === 3 || n === 7) return n;
    return 1;
  } catch {
    return 1;
  }
}

export function saveLeadTime(days: ReminderLeadDays): void {
  try {
    localStorage.setItem(LEAD_TIME_KEY, String(days));
  } catch {
    // ignore
  }
}

// ── Onboarded flag ──

export function isOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setOnboarded(val: boolean): void {
  try {
    localStorage.setItem(ONBOARDED_KEY, val ? 'true' : 'false');
  } catch {
    // ignore
  }
}

// ── Browser notification setting ──

export function isNotificationsEnabled(): boolean {
  try {
    return localStorage.getItem(NOTIFICATIONS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setNotificationsEnabled(val: boolean): void {
  try {
    localStorage.setItem(NOTIFICATIONS_KEY, val ? 'true' : 'false');
  } catch {
    // ignore
  }
}

// ── Clear all data ──

export function clearAllData(): void {
  try {
    localStorage.removeItem(SUBS_KEY);
    localStorage.removeItem(BUDGET_KEY);
    localStorage.removeItem(THEME_KEY);
    localStorage.removeItem(LEAD_TIME_KEY);
    localStorage.removeItem(ONBOARDED_KEY);
    localStorage.removeItem(NOTIFICATIONS_KEY);
  } catch {
    // ignore
  }
}
