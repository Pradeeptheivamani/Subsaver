/**
 * Date utilities for the reminder job.
 *
 * All date calculations are performed in Asia/Kolkata (IST) timezone.
 * We never use server local time or toISOString() for calendar dates.
 *
 * These functions are intentionally re-implemented here rather than
 * imported from the frontend package to keep server/ fully independent.
 */

export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';

/**
 * Returns today's date string (YYYY-MM-DD) in Asia/Kolkata timezone.
 */
export function todayIST(now?: Date): string {
  const d = now ?? new Date();
  // Use Intl to extract year/month/day in IST
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);

  const year = parts.find(p => p.type === 'year')?.value ?? '';
  const month = parts.find(p => p.type === 'month')?.value ?? '';
  const day = parts.find(p => p.type === 'day')?.value ?? '';
  return `${year}-${month}-${day}`;
}

/**
 * Parse a "YYYY-MM-DD" string into the components { year, month (1-12), day }.
 */
export function parseDateParts(s: string): { year: number; month: number; day: number } {
  const parts = s.split('-');
  return {
    year: Number(parts[0]),
    month: Number(parts[1]),
    day: Number(parts[2]),
  };
}

/**
 * Returns the last calendar day of a given year/month (1-based month).
 */
function lastDayOfMonth(year: number, month: number): number {
  // month is 1-based; new Date(year, month, 0) gives last day of previous month
  return new Date(year, month, 0).getDate();
}

/**
 * Advance a YYYY-MM-DD date string by the given number of months,
 * clamping to month-end safely.
 * anchorDay: the original anchor day (e.g. 31) to restore after a short month.
 */
export function addMonths(dateStr: string, months: number, anchorDay?: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const anchor = anchorDay ?? day;

  // Compute target year and month (1-based)
  let targetYear = year + Math.floor((month - 1 + months) / 12);
  let targetMonth = ((month - 1 + months) % 12) + 1;
  if (targetMonth < 1) {
    targetMonth += 12;
    targetYear -= 1;
  }

  const maxDay = lastDayOfMonth(targetYear, targetMonth);
  const targetDay = Math.min(anchor, maxDay);
  const mm = String(targetMonth).padStart(2, '0');
  const dd = String(targetDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

/**
 * Compute the number of months to advance per billing cycle.
 */
function cycleMonths(cycle: BillingCycle): number {
  if (cycle === 'monthly') return 1;
  if (cycle === 'quarterly') return 3;
  return 12;
}

/**
 * Given a stored nextRenewal date and billing cycle, return the next renewal
 * date string that is >= a given "today" string.
 *
 * This walks forward from the stored anchor date until it finds the first
 * renewal date >= today, using month-end-safe arithmetic.
 *
 * Returns the first renewal date that falls ON or AFTER today.
 */
export function getNextRenewalOnOrAfter(
  storedNextRenewal: string,
  cycle: BillingCycle,
  today: string,
): string {
  const months = cycleMonths(cycle);
  const { day: anchorDay } = parseDateParts(storedNextRenewal);

  let current = storedNextRenewal;

  // Walk forward until we reach or pass today
  while (current < today) {
    current = addMonths(current, months, anchorDay);
  }

  return current;
}

/**
 * Returns the number of days between two YYYY-MM-DD date strings.
 * Positive if b > a (b is in the future relative to a).
 */
export function daysBetween(a: string, b: string): number {
  const { year: ay, month: am, day: ad } = parseDateParts(a);
  const { year: by, month: bm, day: bd } = parseDateParts(b);
  const msA = Date.UTC(ay, am - 1, ad);
  const msB = Date.UTC(by, bm - 1, bd);
  return Math.round((msB - msA) / 86_400_000);
}

/**
 * Add a number of days to a YYYY-MM-DD string, returning the new YYYY-MM-DD string.
 */
export function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

/**
 * Format a YYYY-MM-DD string as a human-readable Indian date: "12 Nov 2026".
 * This is performed without timezone conversion — we just parse the components.
 */
export function formatDateIndian(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  // Use Intl with a fixed UTC date to avoid any timezone shift
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format a number as Indian Rupees: "₹1,299".
 */
export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Escape a string for safe embedding in HTML to prevent injection.
 */
export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

