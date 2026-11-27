// ── Local-date helpers ──
// All date strings are YYYY-MM-DD in local time.
// Never use toISOString() or new Date("YYYY-MM-DD").

import type { BillingCycle, Subscription } from '../types';

/** Parse a "YYYY-MM-DD" string into a local Date (noon to avoid DST boundaries). */
export function parseLocalDate(s: string): Date {
  const parts = s.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** Format a Date to "YYYY-MM-DD" using local time components. */
export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Today in "YYYY-MM-DD" using local time. */
export function todayString(): string {
  return toLocalDateString(new Date());
}

/** Days between reference date and target "YYYY-MM-DD". Negative = overdue. */
export function daysUntil(targetDateStr: string, fromDateStr?: string): number {
  const target = parseLocalDate(targetDateStr);
  let base: Date;
  if (fromDateStr) {
    base = parseLocalDate(fromDateStr);
  } else {
    const now = new Date();
    base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  }
  return Math.round((target.getTime() - base.getTime()) / 86_400_000);
}

/** Human-readable "in N days" / "today" / "tomorrow" / "N days ago". */
export function daysUntilLabel(dateStr: string, fromDateStr?: string): string {
  const d = daysUntil(dateStr, fromDateStr);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d > 1) return `in ${d} days`;
  if (d === -1) return '1 day ago';
  return `${Math.abs(d)} days ago`;
}

/**
 * Get next renewal date based on a starting date and billing cycle.
 * Handles month-end edge cases (e.g., Jan 31 -> Feb 28 -> Mar 31).
 */
export function getNextRenewalDate(start: Date, cycle: BillingCycle, targetDay?: number): Date {
  const months = cycle === 'monthly' ? 1 : cycle === 'quarterly' ? 3 : 12;
  const y = start.getFullYear();
  const m = start.getMonth();
  const d = targetDay ?? start.getDate();
  
  // Last day of the target month
  const lastDayOfTargetMonth = new Date(y, m + months + 1, 0, 12, 0, 0).getDate();
  const actualDay = Math.min(d, lastDayOfTargetMonth);
  return new Date(y, m + months, actualDay, 12, 0, 0);
}

/** Get the next N upcoming renewal dates starting from a given date string. */
export function getNextRenewals(startDateStr: string, cycle: BillingCycle, count: number): string[] {
  const results: string[] = [];
  let current = parseLocalDate(startDateStr);
  const anchorDay = current.getDate();

  for (let i = 0; i < count; i++) {
    results.push(toLocalDateString(current));
    current = getNextRenewalDate(current, cycle, anchorDay);
  }
  return results;
}

/** Trial boundaries status: active (daysLeft >= 1), ends-today (daysLeft === 0), ended (daysLeft < 0). */
export interface TrialStatus {
  daysLeft: number;
  status: 'active' | 'ends-today' | 'ended';
  label: string;
}

export function getTrialStatus(trialEndDateStr: string, fromDateStr?: string): TrialStatus {
  const daysLeft = daysUntil(trialEndDateStr, fromDateStr);
  if (daysLeft > 1) {
    return { daysLeft, status: 'active', label: `Trial ends in ${daysLeft} days` };
  }
  if (daysLeft === 1) {
    return { daysLeft, status: 'active', label: 'Trial ends tomorrow' };
  }
  if (daysLeft === 0) {
    return { daysLeft, status: 'ends-today', label: 'Trial ends today' };
  }
  return { daysLeft, status: 'ended', label: `Trial ended ${Math.abs(daysLeft)} days ago` };
}

/** Format "YYYY-MM-DD" to human-readable Indian local string: "12 Nov 2026". */
export function formatDateHuman(dateStr: string): string {
  if (!dateStr) return '';
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Returns all renewal dates for subscriptions in a specific year and month (0-11).
 * Uses month-end safe renewal propagation from each subscription's anchor nextRenewal date.
 */
export function getRenewalsForMonth(
  subs: Subscription[],
  year: number,
  month: number,
): Map<string, Subscription[]> {
  const map = new Map<string, Subscription[]>();
  const monthStart = new Date(year, month, 1, 12, 0, 0);
  const monthEnd = new Date(year, month + 1, 0, 12, 0, 0);

  for (const sub of subs) {
    const anchorDate = parseLocalDate(sub.nextRenewal);
    const anchorDay = anchorDate.getDate();
    let current = anchorDate;

    // If anchor is after this month, rewind or check if it falls in this month
    if (current > monthEnd) {
      // Walk backwards to see if it occurred in this month
      // For forward tracking, we only project from anchor forward.
      // But if user entered a renewal in future, we don't assume past history.
      continue;
    }

    // Advance until we reach or pass monthStart
    while (current < monthStart) {
      current = getNextRenewalDate(current, sub.billingCycle, anchorDay);
    }

    // Collect all occurrences within this month
    while (current <= monthEnd) {
      const dateKey = toLocalDateString(current);
      const existing = map.get(dateKey) ?? [];
      existing.push(sub);
      map.set(dateKey, existing);
      current = getNextRenewalDate(current, sub.billingCycle, anchorDay);
    }
  }

  return map;
}
