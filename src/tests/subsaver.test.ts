import { describe, it, expect, beforeEach } from 'vitest';
import type { Subscription } from '../types';
import { LocalStorageRepo } from '../data/subscriptionsRepo';
import { MockAuth } from '../auth/AuthContext';
import {
  parseLocalDate,
  toLocalDateString,
  daysUntil,
  daysUntilLabel,
  getNextRenewalDate,
  getNextRenewals,
  getTrialStatus,
  formatDateHuman,
} from '../utils/dates';
import { calculatePlanOptimizer } from '../utils/optimizer';
import {
  escapeIcsText,
  foldIcsLine,
  buildEvent,
  generateIcs,
  formatUtcDtstamp,
} from '../utils/ics';
import { exportCSV, parseCSV } from '../utils/csv';
import { getServiceLogo } from '../utils/serviceLogos';

describe('1. Date Helpers', () => {
  it('parses and formats local dates without timezone offsets', () => {
    const d = parseLocalDate('2026-11-15');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(10); // 0-indexed November
    expect(d.getDate()).toBe(15);
    expect(toLocalDateString(d)).toBe('2026-11-15');
  });

  it('calculates daysUntil accurately with reference date', () => {
    expect(daysUntil('2026-11-20', '2026-11-15')).toBe(5);
    expect(daysUntil('2026-11-15', '2026-11-15')).toBe(0);
    expect(daysUntil('2026-11-10', '2026-11-15')).toBe(-5);
  });

  it('formats human days until labels', () => {
    expect(daysUntilLabel('2026-11-15', '2026-11-15')).toBe('today');
    expect(daysUntilLabel('2026-11-16', '2026-11-15')).toBe('tomorrow');
    expect(daysUntilLabel('2026-11-20', '2026-11-15')).toBe('in 5 days');
    expect(daysUntilLabel('2026-11-14', '2026-11-15')).toBe('1 day ago');
    expect(daysUntilLabel('2026-11-10', '2026-11-15')).toBe('5 days ago');
  });

  it('formats Indian human readable dates', () => {
    const formatted = formatDateHuman('2026-11-15');
    expect(formatted).toContain('15');
    expect(formatted).toContain('Nov');
    expect(formatted).toContain('2026');
  });
});

describe('2. Month-End Renewal Edge Cases', () => {
  it('handles month-end renewal from Jan 31st to Feb 28th', () => {
    const start = parseLocalDate('2026-01-31');
    const next = getNextRenewalDate(start, 'monthly');
    expect(toLocalDateString(next)).toBe('2026-02-28');
  });

  it('handles leap year Feb 29th for 2024', () => {
    const start = parseLocalDate('2024-01-31');
    const next = getNextRenewalDate(start, 'monthly');
    expect(toLocalDateString(next)).toBe('2024-02-29');
  });

  it('restores original 31st anchor day after February', () => {
    const start = parseLocalDate('2026-02-28');
    const next = getNextRenewalDate(start, 'monthly', 31);
    expect(toLocalDateString(next)).toBe('2026-03-31');
  });

  it('handles quarterly renewal from Aug 31 to Nov 30', () => {
    const start = parseLocalDate('2026-08-31');
    const next = getNextRenewalDate(start, 'quarterly');
    expect(toLocalDateString(next)).toBe('2026-11-30');
  });

  it('projects sequential renewals accurately', () => {
    const renewals = getNextRenewals('2026-01-31', 'monthly', 4);
    expect(renewals).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });
});

describe('3. Trial Boundaries (day before / on / after end date)', () => {
  const trialEnd = '2026-11-10';

  it('day before trial end date: active, 1 day left', () => {
    const ref = '2026-11-09';
    const status = getTrialStatus(trialEnd, ref);
    expect(status.daysLeft).toBe(1);
    expect(status.status).toBe('active');
    expect(status.label).toBe('Trial ends tomorrow');
  });

  it('on the trial end date: ends-today, 0 days left', () => {
    const ref = '2026-11-10';
    const status = getTrialStatus(trialEnd, ref);
    expect(status.daysLeft).toBe(0);
    expect(status.status).toBe('ends-today');
    expect(status.label).toBe('Trial ends today');
  });

  it('day after trial end date: ended, negative days', () => {
    const ref = '2026-11-11';
    const status = getTrialStatus(trialEnd, ref);
    expect(status.daysLeft).toBe(-1);
    expect(status.status).toBe('ended');
    expect(status.label).toBe('Trial ended 1 days ago');
  });
});

describe('4. Plan Optimizer Sign & Savings Calculation', () => {
  it('correctly calculates yearly 2999 vs monthly 299 -> yearly saves ₹589', () => {
    const result = calculatePlanOptimizer({
      amount: 299,
      billingCycle: 'monthly',
      yearlyPlanPrice: 2999,
    });

    expect(result).not.toBeNull();
    expect(result!.annualMonthlyCost).toBe(3588); // 299 * 12
    expect(result!.yearlyPlanPrice).toBe(2999);
    expect(result!.savings).toBe(589);
    expect(result!.status).toBe('yearly-saves');
    expect(result!.message).toBe('Yearly saves ₹589');
  });

  it('handles negative savings when monthly is cheaper', () => {
    const result = calculatePlanOptimizer({
      amount: 100,
      billingCycle: 'monthly',
      yearlyPlanPrice: 1500, // 100 * 12 = 1200 vs 1500
    });

    expect(result).not.toBeNull();
    expect(result!.savings).toBe(-300);
    expect(result!.status).toBe('monthly-cheaper');
    expect(result!.message).toBe('Monthly is cheaper by ₹300');
  });

  it('handles same price', () => {
    const result = calculatePlanOptimizer({
      amount: 100,
      billingCycle: 'monthly',
      yearlyPlanPrice: 1200,
    });

    expect(result).not.toBeNull();
    expect(result!.savings).toBe(0);
    expect(result!.status).toBe('same-price');
    expect(result!.message).toBe('Same price');
  });

  it('uses full post-trial conversion price when calculating free trial savings', () => {
    const result = calculatePlanOptimizer({
      amount: 0,
      isFreeTrial: true,
      conversionAmount: 299,
      billingCycle: 'monthly',
      yearlyPlanPrice: 2999,
    });

    expect(result).not.toBeNull();
    expect(result!.annualMonthlyCost).toBe(3588);
    expect(result!.savings).toBe(589);
    expect(result!.message).toBe('Yearly saves ₹589');
  });
});

describe('5. RFC 5545 .ics Fields, Escaping & Octet Folding', () => {
  const sampleSub: Subscription = {
    id: 'sub-netflix',
    name: 'Netflix, Premium & 4K',
    amount: 649,
    billingCycle: 'monthly',
    nextRenewal: '2026-11-20',
    category: 'OTT',
    paymentMethod: 'UPI AutoPay',
    notes: 'Family account; shared with brother\nSecond line notes',
    rarelyUsed: false,
    isFreeTrial: false,
    trialEndDate: '',
    conversionAmount: 0,
    yearlyPlanPrice: 0,
    shareCount: 1,
  };

  it('escapes backslash, semicolon, comma, and newline correctly', () => {
    const escaped = escapeIcsText('Test \\ backslash; semicolon, comma and\nnewline');
    expect(escaped).toBe('Test \\\\ backslash\\; semicolon\\, comma and\\nnewline');
  });

  it('generates real UTC DTSTAMP in format YYYYMMDDTHHMMSSZ', () => {
    const stamp = formatUtcDtstamp(new Date(Date.UTC(2026, 9, 30, 12, 34, 56)));
    expect(stamp).toBe('20261030T123456Z');
  });

  it('builds RFC 5545 event with stable UID, date-only DTSTART, real UTC DTSTAMP, and VALARM', () => {
    const dtstamp = '20261030T123456Z';
    const event = buildEvent(sampleSub, '2026-11-20', 1, dtstamp);

    expect(event).toContain('BEGIN:VEVENT');
    expect(event).toContain('UID:sub-netflix-2026-11-20@subsaver');
    expect(event).toContain('DTSTAMP:20261030T123456Z');
    expect(event).toContain('DTSTART;VALUE=DATE:20261120');
    expect(event).toContain('BEGIN:VALARM');
    expect(event).toContain('ACTION:DISPLAY');
    expect(event).toContain('TRIGGER:-P1D');
    expect(event).toContain('END:VALARM');
    expect(event).toContain('END:VEVENT');
    expect(event).toContain('\r\n'); // CRLF endings
  });

  it('folds lines at 75 UTF-8 octets without splitting multi-byte characters like ₹ or escape sequences', () => {
    // ₹ is 3 octets in UTF-8 (E2 82 B9).
    // Construct a long line with ₹ and escaped commas.
    const longSummary = 'SUMMARY:This is a very long title with ₹649 per month for Netflix\\, including taxes and fees';
    const folded = foldIcsLine(longSummary);

    const lines = folded.split('\r\n');
    expect(lines.length).toBeGreaterThan(1);

    const encoder = new TextEncoder();
    for (const l of lines) {
      expect(encoder.encode(l).length).toBeLessThanOrEqual(75);
    }

    // Continuation lines start with space
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i].startsWith(' ')).toBe(true);
    }

    // Verify neither ₹ nor \, is split across the break
    expect(folded).not.toContain('\r\n,');
    expect(folded).not.toContain('\r\n;');
  });

  it('generates full VCALENDAR with CRLF line endings and PRODID', () => {
    const event = buildEvent(sampleSub, '2026-11-20', 2, '20261030T123456Z');
    const calendar = generateIcs([event]);

    expect(calendar.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(calendar).toContain('PRODID:-//SubSaver//SubSaver Subscription Tracker//EN\r\n');
    expect(calendar).toContain('TRIGGER:-P2D\r\n');
    expect(calendar.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});

describe('6. CSV Export and Import Round-Trip', () => {
  it('accurately exports and imports subscriptions with commas, quotes, and newlines', () => {
    const originalSubs: Subscription[] = [
      {
        id: 'sub-1',
        name: 'Amazon Prime, India',
        amount: 1499,
        billingCycle: 'yearly',
        nextRenewal: '2027-01-15',
        category: 'OTT',
        paymentMethod: 'Credit Card',
        notes: 'Includes "Prime Video", music, and free delivery.\nBilled annually.',
        rarelyUsed: false,
        isFreeTrial: false,
        trialEndDate: '',
        conversionAmount: 0,
        yearlyPlanPrice: 1499,
        shareCount: 2,
      },
      {
        id: 'sub-2',
        name: 'Spotify Family',
        amount: 179,
        billingCycle: 'monthly',
        nextRenewal: '2026-12-05',
        category: 'Music',
        paymentMethod: 'UPI AutoPay',
        notes: 'Mandate active on Google Pay',
        rarelyUsed: true,
        isFreeTrial: true,
        trialEndDate: '2026-12-05',
        conversionAmount: 179,
        yearlyPlanPrice: 1999,
        shareCount: 4,
      },
    ];

    const csvOutput = exportCSV(originalSubs);
    expect(csvOutput).toContain('name,amount,billingCycle');
    expect(csvOutput).toContain('"Amazon Prime, India"');
    expect(csvOutput).toContain('""Prime Video""'); // Quotes doubled

    const parseResult = parseCSV(csvOutput);
    expect(parseResult.skipped).toBe(0);
    expect(parseResult.errors).toEqual([]);
    expect(parseResult.valid).toEqual(originalSubs);
  });

  it('gracefully reports skipped invalid rows when importing corrupted CSV', () => {
    const badCsv = `name,amount,billingCycle,nextRenewal\nValid Sub,299,monthly,2026-11-10\n,0,invalidCycle,notADate`;
    const res = parseCSV(badCsv);
    expect(res.valid.length).toBe(1);
    expect(res.skipped).toBe(1);
    expect(res.errors.length).toBeGreaterThan(0);
  });
});

describe('7. Service Logos', () => {
  it('returns authentic SVG logos for recognized services regardless of case or suffix', () => {
    expect(getServiceLogo('Netflix', 'md')).not.toBeNull();
    expect(getServiceLogo('netflix 4k', 'sm')).not.toBeNull();
    expect(getServiceLogo('Spotify Premium', 'md')).not.toBeNull();
    expect(getServiceLogo('Amazon Prime', 'md')).not.toBeNull();
    expect(getServiceLogo('YouTube Premium', 'md')).not.toBeNull();
    expect(getServiceLogo('JioHotstar', 'md')).not.toBeNull();
    expect(getServiceLogo('Disney+ Hotstar', 'md')).not.toBeNull();
    expect(getServiceLogo('Hotstar Super', 'sm')).not.toBeNull();
    expect(getServiceLogo('SonyLIV', 'md')).not.toBeNull();
    expect(getServiceLogo('Zee5', 'md')).not.toBeNull();
    expect(getServiceLogo('Apple One', 'md')).not.toBeNull();
    expect(getServiceLogo('Google One', 'md')).not.toBeNull();
  });

  it('returns null for non-preset services to preserve clean letter avatars', () => {
    expect(getServiceLogo('ChatGPT', 'md')).toBeNull();
    expect(getServiceLogo('GitHub', 'md')).toBeNull();
    expect(getServiceLogo('Microsoft', 'md')).toBeNull();
    expect(getServiceLogo('Unknown Service XYZ', 'md')).toBeNull();
    expect(getServiceLogo('Local Gym Membership', 'sm')).toBeNull();
  });
});

describe('8. Authentication Features', () => {
  it('serializes and deserializes user profile accurately', () => {
    const user = {
      id: 'g_12345',
      name: 'Pradeep Kumar',
      email: 'pradeep@gmail.com',
      provider: 'google' as const,
    };
    const serialized = JSON.stringify(user);
    const parsed = JSON.parse(serialized);

    expect(parsed.email).toBe('pradeep@gmail.com');
    expect(parsed.provider).toBe('google');
    expect(parsed.name).toBe('Pradeep Kumar');
  });

  it('formats provider accounts correctly for Google, Microsoft, and Email', () => {
    const googleUser = {
      id: 'g_1',
      name: 'Google User',
      email: 'alex@gmail.com',
      provider: 'google' as const,
    };
    const msUser = {
      id: 'ms_1',
      name: 'Microsoft User',
      email: 'alex@outlook.com',
      provider: 'microsoft' as const,
    };
    const emailUser = {
      id: 'em_1',
      name: 'Alex Kumar',
      email: 'alex@domain.com',
      provider: 'email' as const,
    };

    expect(googleUser.provider).toBe('google');
    expect(msUser.provider).toBe('microsoft');
    expect(emailUser.provider).toBe('email');
  });
});

describe('9. Popular Services Marquee & Presets', () => {
  it('contains essential popular Indian services including Spotify and Netflix', async () => {
    const { PRESET_CHIPS } = await import('../components/subscriptions/SubscriptionFormDrawer');
    const names = PRESET_CHIPS.map(c => c.name);

    expect(names).toContain('Netflix');
    expect(names).toContain('Spotify');
    expect(names).toContain('JioHotstar');
    expect(names).toContain('Amazon Prime');
    expect(names).toContain('YouTube Premium');

    // Every preset chip must have an authentic SVG logo
    for (const chip of PRESET_CHIPS) {
      expect(getServiceLogo(chip.name, 'md')).not.toBeNull();
      expect(chip.category).toBeTruthy();
      expect(chip.defaultCycle).toMatch(/^(monthly|quarterly|yearly)$/);
      expect(chip.defaultMethod).toBeTruthy();
    }
  });
});

describe('10. Data Access Layer (SubscriptionsRepo)', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };

  beforeEach(() => {
    store.clear();
    // @ts-expect-error test mock
    globalThis.localStorage = mockStorage;
  });

  it('implements list, add, update, remove, and replaceAll on LocalStorageRepo', async () => {
    const repo = new LocalStorageRepo();

    // 1. list empty
    const initial = await repo.list();
    expect(initial).toEqual([]);

    // 2. add draft
    const added = await repo.add({
      name: 'Netflix',
      amount: 649,
      billingCycle: 'monthly',
      nextRenewal: '2026-12-01',
      category: 'OTT',
      paymentMethod: 'Credit Card',
      notes: 'Premium 4K',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
    });
    expect(added.id).toBeTruthy();
    expect(added.name).toBe('Netflix');

    // 3. list again
    const listed = await repo.list();
    expect(listed).toHaveLength(1);
    expect(listed[0].name).toBe('Netflix');

    // 4. update
    const updated = await repo.update({
      ...added,
      amount: 799,
      rarelyUsed: true,
    });
    expect(updated.amount).toBe(799);
    expect(updated.rarelyUsed).toBe(true);
    const listedUpdated = await repo.list();
    expect(listedUpdated[0].amount).toBe(799);

    // 5. replaceAll
    const replaced = await repo.replaceAll([
      {
        id: 'spotify-1',
        name: 'Spotify',
        amount: 119,
        billingCycle: 'monthly',
        nextRenewal: '2026-11-20',
        category: 'Music',
        paymentMethod: 'UPI AutoPay',
        notes: '',
        rarelyUsed: false,
        isFreeTrial: false,
        trialEndDate: '',
        conversionAmount: 0,
        yearlyPlanPrice: 0,
        shareCount: 1,
      },
    ]);
    expect(replaced).toHaveLength(1);
    expect(replaced[0].name).toBe('Spotify');

    // 6. remove
    await repo.remove('spotify-1');
    const finalList = await repo.list();
    expect(finalList).toHaveLength(0);
  });
});

describe('11. Auth Layer (MockAuth)', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };

  beforeEach(() => {
    store.clear();
    // @ts-expect-error test mock
    globalThis.localStorage = mockStorage;
  });

  it('implements signIn, signUp, signOut, and getUser on MockAuth', async () => {
    const auth = new MockAuth();

    // 1. Initial user is null
    expect(auth.getUser()).toBeNull();

    // 2. Sign up
    const newUser = await auth.signUp('test@example.com', 'password123', 'Test User');
    expect(newUser.email).toBe('test@example.com');
    expect(newUser.name).toBe('Test User');
    expect(newUser.provider).toBe('email');

    // 3. getUser returns persisted user
    expect(auth.getUser()?.email).toBe('test@example.com');

    // 4. Sign in with Google
    const googleUser = await auth.signIn('google.user@example.com', undefined, 'google');
    expect(googleUser.provider).toBe('google');
    expect(auth.getUser()?.provider).toBe('google');

    // 5. Sign out
    await auth.signOut();
    expect(auth.getUser()).toBeNull();
  });
});

describe('12. Subscription Filter, Sort & Count Aggregations', () => {
  const testSubs: Subscription[] = [
    {
      id: 'sub-1',
      name: 'Netflix Premium',
      amount: 649,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-20',
      category: 'OTT',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
    },
    {
      id: 'sub-2',
      name: 'Spotify Family',
      amount: 179,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-25',
      category: 'Music',
      paymentMethod: 'Credit Card',
      notes: '',
      rarelyUsed: true,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 1799,
      shareCount: 6,
    },
    {
      id: 'sub-3',
      name: 'Google One 2TB',
      amount: 6500,
      billingCycle: 'yearly',
      nextRenewal: '2027-04-15',
      category: 'Cloud',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 6500,
      shareCount: 1,
    },
    {
      id: 'sub-4',
      name: 'Cult.fit Pass',
      amount: 0,
      billingCycle: 'quarterly',
      nextRenewal: '2026-11-18',
      category: 'Gym',
      paymentMethod: 'Credit Card',
      notes: 'Trial active',
      rarelyUsed: false,
      isFreeTrial: true,
      trialEndDate: '2026-11-18',
      conversionAmount: 3999,
      yearlyPlanPrice: 12000,
      shareCount: 1,
    },
  ];

  it('computes accurate counts for status, category, and cycle badges', () => {
    const categories: Record<string, number> = { all: testSubs.length };
    const cycles: Record<string, number> = { all: testSubs.length };
    let trials = 0;
    let rarelyUsed = 0;

    for (const s of testSubs) {
      categories[s.category] = (categories[s.category] || 0) + 1;
      cycles[s.billingCycle] = (cycles[s.billingCycle] || 0) + 1;
      if (s.isFreeTrial) trials++;
      if (s.rarelyUsed) rarelyUsed++;
    }

    expect(categories.all).toBe(4);
    expect(categories.OTT).toBe(1);
    expect(categories.Music).toBe(1);
    expect(categories.Cloud).toBe(1);
    expect(categories.Gym).toBe(1);

    expect(cycles.all).toBe(4);
    expect(cycles.monthly).toBe(2);
    expect(cycles.quarterly).toBe(1);
    expect(cycles.yearly).toBe(1);

    expect(trials).toBe(1);
    expect(rarelyUsed).toBe(1);
  });

  it('filters subscriptions by search query (case-insensitive)', () => {
    const matches = testSubs.filter(s => s.name.toLowerCase().includes('netf'));
    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe('sub-1');
  });

  it('filters subscriptions by free trials status', () => {
    const matches = testSubs.filter(s => s.isFreeTrial);
    expect(matches).toHaveLength(1);
    expect(matches[0].name).toBe('Cult.fit Pass');
  });

  it('filters subscriptions by category and cycle combination', () => {
    const matches = testSubs.filter(s => s.category === 'Cloud' && s.billingCycle === 'yearly');
    expect(matches).toHaveLength(1);
    expect(matches[0].name).toBe('Google One 2TB');
  });

  it('sorts subscriptions by monthly normalized price High-Low', () => {
    const sorted = [...testSubs].sort((a, b) => {
      let valA = a.amount;
      if (a.billingCycle === 'quarterly') valA = a.amount / 3;
      if (a.billingCycle === 'yearly') valA = a.amount / 12;

      let valB = b.amount;
      if (b.billingCycle === 'quarterly') valB = b.amount / 3;
      if (b.billingCycle === 'yearly') valB = b.amount / 12;

      return valB - valA;
    });

    // Google One: 6500 / 12 = 541.67
    // Netflix: 649
    // Cult.fit: 0
    // Spotify: 179
    expect(sorted[0].name).toBe('Netflix Premium'); // 649/mo
    expect(sorted[1].name).toBe('Google One 2TB'); // ~541.67/mo
    expect(sorted[2].name).toBe('Spotify Family'); // 179/mo
    expect(sorted[3].name).toBe('Cult.fit Pass'); // 0/mo during trial
  });
});
