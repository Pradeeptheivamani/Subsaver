import { todayIST } from '../utils/dateUtils.js';

interface UserTracker {
  count: number;
  date: string;
}

interface GlobalTracker {
  count: number;
  date: string;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  reason?: 'user' | 'global';
}

/**
 * Tracks daily dynamic lookup limits per user (max 10) and globally (LOOKUP_DAILY_CAP).
 * Uses IST date boundaries consistent with the reminder system.
 */
export class CatalogLookupRateLimiter {
  private userLookups = new Map<string, UserTracker>();
  private globalLookups: GlobalTracker = { count: 0, date: '' };

  public checkAndIncrement(userId: string, globalCap: number, customDate?: string): RateLimitCheckResult {
    const today = customDate ?? todayIST();

    // 1. Check user limit (10 per day)
    const userRec = this.userLookups.get(userId);
    const userCount = userRec && userRec.date === today ? userRec.count : 0;
    if (userCount >= 10) {
      return { allowed: false, reason: 'user' };
    }

    // 2. Check global limit (LOOKUP_DAILY_CAP)
    const globalCount = this.globalLookups.date === today ? this.globalLookups.count : 0;
    if (globalCount >= globalCap) {
      return { allowed: false, reason: 'global' };
    }

    // Increment both
    this.userLookups.set(userId, { count: userCount + 1, date: today });
    this.globalLookups = { count: globalCount + 1, date: today };

    return { allowed: true };
  }

  public reset(): void {
    this.userLookups.clear();
    this.globalLookups = { count: 0, date: '' };
  }
}

export const lookupRateLimiter = new CatalogLookupRateLimiter();
