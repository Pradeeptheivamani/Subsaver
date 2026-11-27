/**
 * Reminder system tests: vitest with fully mocked mailer and Mongoose models.
 *
 * Tests required:
 *  1. Lead-day matching (exact day match triggers email)
 *  2. Month-end renewals (Jan 31 → Feb 28 → Mar 31)
 *  3. Trial end reminders (trialEndDate used instead of nextRenewal)
 *  4. IST date boundary (just before and after midnight IST)
 *  5. Digest: groups several subscriptions into ONE email
 *  6. Idempotency: run twice, one email sent
 *  7. Failed send is retried on next run (log row removed)
 *  8. Unsubscribe token valid / invalid / tampered
 *  9. Cron endpoint rejects a missing or wrong secret
 * 10. Test email rate limit (3 per hour per user)
 * 11. HTML escaping of a subscription named <script>alert(1)</script>
 * 12. User never receives another user's subscriptions
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { PassThrough } from 'node:stream';
import { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';

// Environment must be configured before any imports that read it
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_reminder_suite_12345';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.CRON_SECRET = 'test-cron-secret-super-secure';
process.env.APP_URL = 'http://localhost:5173';
process.env.API_URL = 'http://localhost:5000';
process.env.MAIL_FROM = '"SubSaver Test" <test@subsaver.app>';
process.env.SMTP_HOST = '';

import { env } from '../src/config/env.js';
env.JWT_SECRET = 'test_jwt_secret_reminder_suite_12345';
env.CRON_SECRET = 'test-cron-secret-super-secure';

// ── Pure unit tests for dateUtils ─────────────────────────────────────────

import {
  todayIST,
  addMonths,
  addDays,
  getNextRenewalOnOrAfter,
  daysBetween,
  escapeHtml,
} from '../src/utils/dateUtils.js';

describe('1. dateUtils — todayIST', () => {
  it('returns YYYY-MM-DD in IST from a UTC Date', () => {
    // 2026-11-11 23:59:59 UTC -> IST is 2026-11-12 05:29:59 -> date "2026-11-12"
    const utcNearMidnight = new Date('2026-11-11T23:59:59Z');
    expect(todayIST(utcNearMidnight)).toBe('2026-11-12');
  });

  it('IST midnight boundary — just before midnight IST stays on same day', () => {
    // 2026-11-11 18:00:00 UTC -> IST is 2026-11-11 23:30:00 -> still "2026-11-11"
    const beforeISTMidnight = new Date('2026-11-11T18:00:00Z');
    expect(todayIST(beforeISTMidnight)).toBe('2026-11-11');
  });

  it('IST midnight boundary — after midnight IST advances date', () => {
    // 2026-11-11 18:31:00 UTC -> IST is 2026-11-12 00:01:00 -> "2026-11-12"
    const afterISTMidnight = new Date('2026-11-12T00:01:00+05:30');
    expect(todayIST(afterISTMidnight)).toBe('2026-11-12');
  });
});

describe('2. dateUtils — addMonths (month-end safety)', () => {
  it('Jan 31 + 1 month = Feb 28 (non-leap year 2026)', () => {
    expect(addMonths('2026-01-31', 1, 31)).toBe('2026-02-28');
  });

  it('Jan 31 + 1 month = Feb 29 (leap year 2024)', () => {
    expect(addMonths('2024-01-31', 1, 31)).toBe('2024-02-29');
  });

  it('Feb 28 + 1 month with anchor 31 = Mar 31', () => {
    expect(addMonths('2026-02-28', 1, 31)).toBe('2026-03-31');
  });

  it('Aug 31 + 3 months (quarterly) = Nov 30', () => {
    expect(addMonths('2026-08-31', 3, 31)).toBe('2026-11-30');
  });

  it('monthly normal case', () => {
    expect(addMonths('2026-11-15', 1, 15)).toBe('2026-12-15');
  });

  it('yearly renewal', () => {
    expect(addMonths('2026-03-01', 12, 1)).toBe('2027-03-01');
  });
});

describe('3. dateUtils — getNextRenewalOnOrAfter', () => {
  it('stored date is in the future — returns it directly', () => {
    expect(getNextRenewalOnOrAfter('2026-12-01', 'monthly', '2026-11-15')).toBe('2026-12-01');
  });

  it('stored date is today — returns today', () => {
    expect(getNextRenewalOnOrAfter('2026-11-15', 'monthly', '2026-11-15')).toBe('2026-11-15');
  });

  it('stored date is in the past — walks forward', () => {
    // Nov 01 + monthly = Dec 01, which is after Nov 20
    expect(getNextRenewalOnOrAfter('2026-11-01', 'monthly', '2026-11-20')).toBe('2026-12-01');
  });

  it('month-end safe walk forward', () => {
    // Jan 31 stored, today is Feb 15 -> next is Feb 28 (clamped)
    expect(getNextRenewalOnOrAfter('2026-01-31', 'monthly', '2026-02-15')).toBe('2026-02-28');
  });
});

describe('4. dateUtils — daysBetween', () => {
  it('same day = 0', () => {
    expect(daysBetween('2026-11-15', '2026-11-15')).toBe(0);
  });

  it('future date returns positive days count', () => {
    expect(daysBetween('2026-11-15', '2026-11-17')).toBe(2);
  });

  it('past date returns negative days count', () => {
    expect(daysBetween('2026-11-15', '2026-11-13')).toBe(-2);
  });
});

describe('5. dateUtils — escapeHtml', () => {
  it('escapes < > & \' "', () => {
    const escaped = escapeHtml('<script>alert("xss" & \'y\')</script>');
    expect(escaped).not.toContain('<script>');
    expect(escaped).toContain('&lt;script&gt;');
    expect(escaped).toContain('&amp;');
    expect(escaped).toContain('&quot;');
    expect(escaped).toContain('&#x27;');
  });

  it('leaves safe text unchanged', () => {
    expect(escapeHtml('Netflix ₹649')).toBe('Netflix ₹649');
  });
});

// ── In-Memory Database & Mocks ────────────────────────────────────────────

interface CapturedEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}
const sentEmails: CapturedEmail[] = [];
let shouldFailSend = false;

vi.mock('../src/utils/mailer.js', () => ({
  sendMail: vi.fn(async (opts: CapturedEmail) => {
    if (shouldFailSend) throw new Error('SMTP connection refused');
    sentEmails.push({ ...opts });
  }),
  getTransporter: vi.fn(),
  setTransporter: vi.fn(),
  resetTransporter: vi.fn(),
}));

interface TestUser {
  _id: { toString(): string };
  email: string;
  passwordHash: string;
  name: string;
  createdAt: Date;
  emailRemindersEnabled: boolean;
  reminderLeadDays: 1 | 2 | 3 | 7;
}

interface TestSub {
  _id: { toString(): string };
  userId: { toString(): string };
  id: string;
  name: string;
  amount: number;
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
  nextRenewal: string;
  category: string;
  paymentMethod: 'UPI AutoPay' | 'Credit Card' | 'Debit Card' | 'Direct' | 'Other';
  notes: string;
  rarelyUsed: boolean;
  isFreeTrial: boolean;
  trialEndDate: string;
  conversionAmount: number;
  yearlyPlanPrice: number;
  shareCount: number;
  toJSON(): Record<string, unknown>;
}

interface TestReminderLog {
  _id: { toString(): string };
  userId: { toString(): string };
  subscriptionId: string;
  renewalDate: string;
  sentAt: Date;
}

interface TestSubscriptionEmailLog {
  _id: { toString(): string };
  userId: { toString(): string };
  subscriptionId: string;
  sentAt: Date;
}

const usersDb: TestUser[] = [];
const subsDb: TestSub[] = [];
const logsDb: TestReminderLog[] = [];
const subEmailLogsDb: TestSubscriptionEmailLog[] = [];
let nextId = 1;

function makeId(): { toString(): string } {
  const hex = (nextId++).toString(16).padStart(24, '0');
  return { toString: () => hex };
}

vi.mock('../src/models/User.js', () => {
  const makeUser = (data: Partial<TestUser>): TestUser => ({
    _id: makeId(),
    email: data.email ?? '',
    passwordHash: data.passwordHash ?? '',
    name: data.name ?? '',
    createdAt: data.createdAt ?? new Date(),
    emailRemindersEnabled: data.emailRemindersEnabled ?? true,
    reminderLeadDays: data.reminderLeadDays ?? 2,
  });

  return {
    User: {
      find: vi.fn((q: { emailRemindersEnabled?: boolean }) => ({
        select: vi.fn(async () => {
          if (q.emailRemindersEnabled === true) {
            return usersDb.filter(u => u.emailRemindersEnabled);
          }
          return [...usersDb];
        }),
      })),
      findById: vi.fn((id: string | { toString(): string }) => {
        const idStr = typeof id === 'object' ? id.toString() : id;
        const user = usersDb.find(u => u._id.toString() === idStr) ?? null;
        return {
          select: vi.fn(async () => user),
          then: (resolve: (v: TestUser | null) => void) => Promise.resolve(user).then(resolve),
          [Symbol.toStringTag]: 'Promise',
        };
      }),
      findByIdAndUpdate: vi.fn(
        (id: string | { toString(): string }, update: Partial<TestUser>) => {
          const idStr = typeof id === 'object' ? id.toString() : id;
          const user = usersDb.find(u => u._id.toString() === idStr);
          if (user) {
            Object.assign(user, update);
          }
          return {
            select: vi.fn(async () => user ?? null),
            then: (resolve: (v: TestUser | null) => void) => Promise.resolve(user ?? null).then(resolve),
            [Symbol.toStringTag]: 'Promise',
          };
        },
      ),
      create: vi.fn(async (data: Partial<TestUser>) => {
        const user = makeUser(data);
        usersDb.push(user);
        return user;
      }),
      findOne: vi.fn(async (q: { email?: string }) => {
        return usersDb.find(u => u.email === q.email) ?? null;
      }),
    },
  };
});

vi.mock('../src/models/Subscription.js', () => {
  const makeSub = (data: Partial<TestSub>): TestSub => ({
    _id: makeId(),
    userId: data.userId ?? makeId(),
    id: data.id ?? String(nextId++),
    name: data.name ?? '',
    amount: data.amount ?? 0,
    billingCycle: data.billingCycle ?? 'monthly',
    nextRenewal: data.nextRenewal ?? '2026-01-01',
    category: data.category ?? 'Other',
    paymentMethod: data.paymentMethod ?? 'Other',
    notes: data.notes ?? '',
    rarelyUsed: data.rarelyUsed ?? false,
    isFreeTrial: data.isFreeTrial ?? false,
    trialEndDate: data.trialEndDate ?? '',
    conversionAmount: data.conversionAmount ?? 0,
    yearlyPlanPrice: data.yearlyPlanPrice ?? 0,
    shareCount: data.shareCount ?? 1,
    toJSON() {
      return {
        id: this.id,
        name: this.name,
        amount: this.amount,
        billingCycle: this.billingCycle,
        nextRenewal: this.nextRenewal,
        paymentMethod: this.paymentMethod,
        isFreeTrial: this.isFreeTrial,
        trialEndDate: this.trialEndDate,
        conversionAmount: this.conversionAmount,
      };
    },
  });

  return {
    Subscription: {
      find: vi.fn((q: { userId?: { toString(): string } | string }) => {
        const uid = typeof q.userId === 'object' ? q.userId.toString() : (q.userId ?? '');
        const results = subsDb.filter(s => s.userId.toString() === uid);
        return {
          sort: vi.fn(async () => results),
          then: (resolve: (v: TestSub[]) => void) => Promise.resolve(results).then(resolve),
          [Symbol.toStringTag]: 'Promise',
        };
      }),
      create: vi.fn(async (data: Partial<TestSub>) => {
        const sub = makeSub(data);
        subsDb.push(sub);
        return sub;
      }),
      findOne: vi.fn(async (q: { userId?: string | { toString(): string }; id?: string }) => {
        const uid = typeof q.userId === 'object' ? q.userId.toString() : q.userId;
        const sub = subsDb.find(s => s.userId.toString() === uid && s.id === q.id);
        if (!sub) return null;
        return {
          ...sub,
          save: vi.fn(async function (this: Record<string, unknown>) {
            const idx = subsDb.findIndex(s => s.userId.toString() === uid && s.id === q.id);
            if (idx !== -1) {
              Object.assign(subsDb[idx], this);
            }
            return this;
          }),
          toJSON: sub.toJSON,
        };
      }),
      findOneAndDelete: vi.fn(async (q: { userId?: string | { toString(): string }; id?: string }) => {
        const uid = typeof q.userId === 'object' ? q.userId.toString() : q.userId;
        const idx = subsDb.findIndex(s => s.userId.toString() === uid && s.id === q.id);
        if (idx === -1) return null;
        return subsDb.splice(idx, 1)[0];
      }),
      bulkWrite: vi.fn(async (ops: Array<{ updateOne?: { filter: { id: string }; update: { $set: Partial<TestSub> } } }>) => {
        for (const op of ops) {
          if (op.updateOne) {
            const doc = op.updateOne.update.$set;
            const idx = subsDb.findIndex(s => s.id === op.updateOne!.filter.id);
            if (idx !== -1) {
              Object.assign(subsDb[idx], doc);
            } else {
              subsDb.push(makeSub(doc));
            }
          }
        }
        return { upsertedCount: ops.length, modifiedCount: 0 };
      }),
    },
  };
});

vi.mock('../src/models/ReminderLog.js', () => {
  return {
    ReminderLog: {
      create: vi.fn(async (data: { userId: { toString(): string } | string; subscriptionId: string; renewalDate: string; sentAt?: Date }) => {
        const userId = typeof data.userId === 'object' ? data.userId.toString() : data.userId;
        const existing = logsDb.find(
          l => l.userId.toString() === userId &&
               l.subscriptionId === data.subscriptionId &&
               l.renewalDate === data.renewalDate,
        );
        if (existing) {
          const err = new Error('Duplicate key') as Error & { code: number };
          err.code = 11000;
          throw err;
        }
        const log: TestReminderLog = {
          _id: makeId(),
          userId: { toString: () => userId },
          subscriptionId: data.subscriptionId,
          renewalDate: data.renewalDate,
          sentAt: data.sentAt ?? new Date(),
        };
        logsDb.push(log);
        return log;
      }),
      findOne: vi.fn(async (q: { userId: { toString(): string } | string; subscriptionId: string; renewalDate: string }) => {
        const userId = typeof q.userId === 'object' ? q.userId.toString() : q.userId;
        return logsDb.find(
          l => l.userId.toString() === userId &&
               l.subscriptionId === q.subscriptionId &&
               l.renewalDate === q.renewalDate,
        ) ?? null;
      }),
      deleteMany: vi.fn(async (q: { _id?: { $in?: Array<{ toString(): string } | string> } }) => {
        if (q._id?.$in) {
          const ids = q._id.$in.map(id => typeof id === 'object' ? id.toString() : id);
          for (const id of ids) {
            const idx = logsDb.findIndex(l => l._id.toString() === id);
            if (idx !== -1) logsDb.splice(idx, 1);
          }
        }
        return { deletedCount: 1 };
      }),
      findByIdAndDelete: vi.fn(async (id: { toString(): string } | string) => {
        const idStr = typeof id === 'string' ? id : id.toString();
        const idx = logsDb.findIndex(l => l._id.toString() === idStr);
        if (idx !== -1) logsDb.splice(idx, 1);
        return null;
      }),
      collection: {
        indexes: vi.fn(async () => []),
        dropIndex: vi.fn(async () => undefined),
      },
    },
  };
});

vi.mock('../src/models/SubscriptionEmailLog.js', () => {
  return {
    SubscriptionEmailLog: {
      create: vi.fn(async (data: { userId: { toString(): string } | string; subscriptionId: string; sentAt?: Date }) => {
        const userId = typeof data.userId === 'object' ? data.userId.toString() : data.userId;
        const existing = subEmailLogsDb.find(
          l => l.userId.toString() === userId && l.subscriptionId === data.subscriptionId,
        );
        if (existing) {
          const err = new Error('Duplicate key') as Error & { code: number };
          err.code = 11000;
          throw err;
        }
        const log: TestSubscriptionEmailLog = {
          _id: makeId(),
          userId: { toString: () => userId },
          subscriptionId: data.subscriptionId,
          sentAt: data.sentAt ?? new Date(),
        };
        subEmailLogsDb.push(log);
        return log;
      }),
      countDocuments: vi.fn(async (q: { userId: { toString(): string } | string; sentAt?: { $gte?: Date } }) => {
        const userId = typeof q.userId === 'object' ? q.userId.toString() : q.userId;
        return subEmailLogsDb.filter(l => {
          if (l.userId.toString() !== userId) return false;
          if (q.sentAt?.$gte && l.sentAt < q.sentAt.$gte) return false;
          return true;
        }).length;
      }),
    },
  };
});

vi.mock('../src/db/connect.js', () => ({
  connectDB: vi.fn(async () => ({})),
  disconnectDB: vi.fn(async () => undefined),
}));

// In-Memory HTTP Dispatcher: runs requests through Express without TCP sockets
interface HttpResponse {
  status: number;
  statusCode: number;
  body: any;
  text: string;
  type: string;
  headers: Record<string, string | string[]>;
}

function dispatch(
  appInstance: Express,
  options: {
    method?: string;
    url: string;
    headers?: Record<string, string>;
    body?: any;
  },
): Promise<HttpResponse> {
  return new Promise((resolve) => {
    const reqStream = new PassThrough();
    const req = new IncomingMessage(reqStream as any);
    req.method = (options.method || 'GET').toUpperCase();
    req.url = options.url;
    req.headers = { host: 'localhost', ...(options.headers || {}) };

    const resStream = new PassThrough();
    const res = new ServerResponse(req);
    res.assignSocket(resStream as any);

    let output = '';
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = function (chunk: any, ...args: any[]) {
      if (chunk) {
        output += Buffer.isBuffer(chunk) ? chunk.toString() : String(chunk);
      }
      return origWrite(chunk, ...args);
    };

    res.end = function (chunk?: any, ...args: any[]) {
      if (chunk) {
        output += Buffer.isBuffer(chunk) ? chunk.toString() : String(chunk);
      }
      const result = origEnd(chunk, ...args);

      let parsed: any = null;
      try {
        parsed = JSON.parse(output);
      } catch {
        parsed = output;
      }

      const contentType = (res.getHeader('content-type') as string) || '';

      resolve({
        status: res.statusCode,
        statusCode: res.statusCode,
        body: parsed,
        text: output,
        type: contentType,
        headers: res.getHeaders() as Record<string, string | string[]>,
      });
      return result;
    };

    if (options.body !== undefined) {
      const payload = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      req.headers['content-type'] = req.headers['content-type'] || 'application/json';
      req.headers['content-length'] = String(Buffer.byteLength(payload));
      appInstance(req, res);
      process.nextTick(() => {
        req.push(payload);
        req.push(null);
      });
    } else {
      appInstance(req, res);
      process.nextTick(() => {
        req.push(null);
      });
    }
  });
}

function makeJwt(userId: string): string {
  const secret = env.JWT_SECRET;
  return jwt.sign({ userId, email: `${userId}@test.com` }, secret, { expiresIn: '7d' });
}

// ── Import App and Job ────────────────────────────────────────────────────

import { createApp } from '../src/app.js';
import { runReminderJob } from '../src/jobs/reminderJob.js';
import { User } from '../src/models/User.js';

const app = createApp();

beforeEach(() => {
  usersDb.length = 0;
  subsDb.length = 0;
  logsDb.length = 0;
  subEmailLogsDb.length = 0;
  sentEmails.length = 0;
  shouldFailSend = false;
});

afterEach(() => {
  vi.clearAllMocks();
});

// ─────────────────────────────────────────────────────────────────────────

describe('6. Lead-day matching', () => {
  it('sends email when subscription renews in exactly reminderLeadDays days', async () => {
    const now = new Date('2026-11-11T06:00:00Z'); // 11:30 IST = Nov 11

    const user = await User.create({
      email: 'alice@test.com',
      passwordHash: 'hashed:pw',
      name: 'Alice',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-1',
      name: 'Netflix',
      amount: 649,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-13', // exactly 2 days away
      category: 'OTT',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    const result = await runReminderJob({ now });
    expect(result.emailsSent).toBe(1);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('alice@test.com');
    expect(sentEmails[0].text).toContain('Netflix');
  });

  it('does NOT send email when renewal is NOT exactly leadDays away', async () => {
    const now = new Date('2026-11-11T06:00:00Z');
    const user = await User.create({
      email: 'bob@test.com',
      passwordHash: 'hashed:pw',
      name: 'Bob',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-2',
      name: 'Spotify',
      amount: 119,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-16', // 5 days away, not 2
      category: 'Music',
      paymentMethod: 'Credit Card',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    const result = await runReminderJob({ now });
    expect(result.emailsSent).toBe(0);
    expect(sentEmails).toHaveLength(0);
  });
});

describe('7. Month-end renewals', () => {
  it('sends email 2 days before month-end-clamped renewal date (Oct 31 -> Nov 30)', async () => {
    // Today: Nov 28 IST; next renewal from Oct 31 (monthly) = Nov 30; leadDays=2 -> Nov 28
    const now = new Date('2026-11-28T06:00:00Z');

    const user = await User.create({
      email: 'david@test.com',
      passwordHash: 'hashed:pw',
      name: 'David',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-gym',
      name: 'GymPass',
      amount: 999,
      billingCycle: 'monthly',
      nextRenewal: '2026-10-31',
      category: 'Gym',
      paymentMethod: 'Debit Card',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    const result = await runReminderJob({ now });
    expect(result.emailsSent).toBe(1);
    expect(sentEmails[0].text).toContain('GymPass');
    expect(sentEmails[0].text).toContain('30 Nov 2026');
  });
});

describe('8. Trial end reminders', () => {
  it('sends reminder for free trial ending in leadDays and labels it correctly', async () => {
    const now = new Date('2026-11-11T06:00:00Z'); // Nov 11 IST
    const user = await User.create({
      email: 'eve@test.com',
      passwordHash: 'hashed:pw',
      name: 'Eve',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-trial',
      name: 'Amazon Prime',
      amount: 0,
      billingCycle: 'yearly',
      nextRenewal: '2026-11-11',
      category: 'OTT',
      paymentMethod: 'Credit Card',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: true,
      trialEndDate: '2026-11-13', // 2 days away
      conversionAmount: 1499,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    const result = await runReminderJob({ now });
    expect(result.emailsSent).toBe(1);
    expect(sentEmails[0].text).toContain('Free trial ends, you will be charged ₹1,499');
    expect(sentEmails[0].text).toContain('Amazon Prime');
  });

  it('does NOT send reminder for already-ended trial', async () => {
    const now = new Date('2026-11-11T06:00:00Z');
    const user = await User.create({
      email: 'frank@test.com',
      passwordHash: 'hashed:pw',
      name: 'Frank',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-expired-trial',
      name: 'JioHotstar',
      amount: 0,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-01',
      category: 'OTT',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: true,
      trialEndDate: '2026-11-05', // already passed
      conversionAmount: 299,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    const result = await runReminderJob({ now });
    expect(result.emailsSent).toBe(0);
  });
});

describe('9. Digest groups several subscriptions into ONE email', () => {
  it('groups 3 matching subscriptions into a single email', async () => {
    const now = new Date('2026-11-11T06:00:00Z');
    const user = await User.create({
      email: 'grace@test.com',
      passwordHash: 'hashed:pw',
      name: 'Grace',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };

    for (const name of ['Netflix', 'Spotify', 'Google One']) {
      subsDb.push({
        _id: makeId(),
        userId,
        id: `sub-${name.toLowerCase().replace(' ', '-')}`,
        name,
        amount: 299,
        billingCycle: 'monthly',
        nextRenewal: '2026-11-13', // all due in 2 days
        category: 'OTT',
        paymentMethod: 'Credit Card',
        notes: '',
        rarelyUsed: false,
        isFreeTrial: false,
        trialEndDate: '',
        conversionAmount: 0,
        yearlyPlanPrice: 0,
        shareCount: 1,
        toJSON: () => ({}),
      });
    }

    const result = await runReminderJob({ now });
    expect(result.emailsSent).toBe(1); // exactly ONE email for all 3
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].text).toContain('Netflix');
    expect(sentEmails[0].text).toContain('Spotify');
    expect(sentEmails[0].text).toContain('Google One');
  });
});

describe('10. Idempotency (run twice, one email)', () => {
  it('running the job twice sends only ONE email due to unique index on ReminderLog', async () => {
    const now = new Date('2026-11-11T06:00:00Z');
    const user = await User.create({
      email: 'helen@test.com',
      passwordHash: 'hashed:pw',
      name: 'Helen',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-idem',
      name: 'Canva Pro',
      amount: 499,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-13',
      category: 'Other',
      paymentMethod: 'Credit Card',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    const firstRun = await runReminderJob({ now });
    expect(firstRun.emailsSent).toBe(1);

    const secondRun = await runReminderJob({ now });
    expect(secondRun.emailsSent).toBe(0);
    expect(secondRun.usersSkipped).toBe(1);

    expect(sentEmails).toHaveLength(1);
  });
});

describe('11. Failed send is retried next run', () => {
  it('removes the log row on failure so the next run retries', async () => {
    const now = new Date('2026-11-11T06:00:00Z');
    shouldFailSend = true;

    const user = await User.create({
      email: 'ivan@test.com',
      passwordHash: 'hashed:pw',
      name: 'Ivan',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-fail',
      name: 'YouTube Premium',
      amount: 139,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-13',
      category: 'OTT',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    const result1 = await runReminderJob({ now });
    expect(result1.emailsFailed).toBe(1);
    expect(logsDb).toHaveLength(0); // log row was deleted on error

    // Mail service recovers
    shouldFailSend = false;
    const result2 = await runReminderJob({ now });
    expect(result2.emailsSent).toBe(1);
    expect(sentEmails).toHaveLength(1);
    expect(logsDb).toHaveLength(1);
  });
});

describe('12. User isolation (user never receives another user\'s subscriptions)', () => {
  it("user A never receives user B's subscriptions", async () => {
    const now = new Date('2026-11-11T06:00:00Z');

    const userA = await User.create({
      email: 'usera@test.com',
      passwordHash: 'hashed:pw',
      name: 'User A',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userB = await User.create({
      email: 'userb@test.com',
      passwordHash: 'hashed:pw',
      name: 'User B',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userAId = { toString: () => userA._id.toString() };
    const userBId = { toString: () => userB._id.toString() };

    subsDb.push({
      _id: makeId(),
      userId: userAId,
      id: 'sub-a',
      name: 'User A Netflix',
      amount: 649,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-13',
      category: 'OTT',
      paymentMethod: 'Credit Card',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    subsDb.push({
      _id: makeId(),
      userId: userBId,
      id: 'sub-b',
      name: 'User B Spotify',
      amount: 119,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-13',
      category: 'Music',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    await runReminderJob({ now });

    expect(sentEmails).toHaveLength(2);

    const emailA = sentEmails.find(e => e.to === 'usera@test.com');
    const emailB = sentEmails.find(e => e.to === 'userb@test.com');

    expect(emailA).toBeDefined();
    expect(emailB).toBeDefined();
    expect(emailA?.text).toContain('User A Netflix');
    expect(emailA?.text).not.toContain('User B Spotify');
    expect(emailB?.text).toContain('User B Spotify');
    expect(emailB?.text).not.toContain('User A Netflix');
  });
});

describe('13. HTML escaping of malicious subscription name', () => {
  it('<script>alert(1)</script> in subscription name is escaped in HTML email', async () => {
    const now = new Date('2026-11-11T06:00:00Z');
    const user = await User.create({
      email: 'xss@test.com',
      passwordHash: 'hashed:pw',
      name: 'XSS User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-xss',
      name: '<script>alert(1)</script>',
      amount: 999,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-13',
      category: 'Other',
      paymentMethod: 'Other',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    await runReminderJob({ now });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].html).not.toContain('<script>alert(1)</script>');
    expect(sentEmails[0].html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('14. Unsubscribe token valid / invalid / tampered', () => {
  it('valid token unsubscribes user and returns 200 HTML page', async () => {
    const user = await User.create({
      email: 'unsub@test.com',
      passwordHash: 'hashed:pw',
      name: 'Unsub User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const { generateUnsubscribeToken } = await import('../src/utils/unsubscribeToken.js');
    const token = generateUnsubscribeToken(user._id.toString());

    const res = await dispatch(app, {
      method: 'GET',
      url: `/api/email/unsubscribe?token=${encodeURIComponent(token)}`,
    });

    expect(res.status).toBe(200);
    expect(res.type).toContain('text/html');
    expect(res.text).toContain('Unsub User');
    expect(user.emailRemindersEnabled).toBe(false);
  });

  it('tampered token returns 400 error page', async () => {
    const { generateUnsubscribeToken } = await import('../src/utils/unsubscribeToken.js');
    const token = generateUnsubscribeToken('user-123');
    const tampered = token.slice(0, -6) + 'tamper';

    const res = await dispatch(app, {
      method: 'GET',
      url: `/api/email/unsubscribe?token=${encodeURIComponent(tampered)}`,
    });

    expect(res.status).toBe(400);
    expect(res.text).toContain('Invalid or expired link');
  });

  it('missing token returns 400 error page', async () => {
    const res = await dispatch(app, {
      method: 'GET',
      url: '/api/email/unsubscribe',
    });

    expect(res.status).toBe(400);
    expect(res.text).toContain('Invalid or expired link');
  });

  it('token with wrong purpose returns 400', async () => {
    const wrongToken = jwt.sign(
      { userId: 'abc', purpose: 'wrong-purpose' },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' },
    );
    const res = await dispatch(app, {
      method: 'GET',
      url: `/api/email/unsubscribe?token=${encodeURIComponent(wrongToken)}`,
    });
    expect(res.status).toBe(400);
  });
});

describe('15. Cron endpoint rejects a missing or wrong secret', () => {
  it('rejects request with missing x-cron-secret header', async () => {
    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/internal/send-reminders',
    });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/unauthorized/i);
  });

  it('rejects request with wrong x-cron-secret header', async () => {
    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/internal/send-reminders',
      headers: { 'x-cron-secret': 'wrong-secret' },
    });
    expect(res.status).toBe(401);
  });

  it('accepts request with correct x-cron-secret header and returns counts only', async () => {
    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/internal/send-reminders',
      headers: { 'x-cron-secret': 'test-cron-secret-super-secure' },
    });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.today).toBe('string');
    expect(typeof res.body.usersChecked).toBe('number');
    expect(typeof res.body.emailsSent).toBe('number');
  });
});

describe('16. Notification settings and test email rate limit', () => {
  it('GET /api/settings/notifications returns 401 without auth', async () => {
    const res = await dispatch(app, {
      method: 'GET',
      url: '/api/settings/notifications',
    });
    expect(res.status).toBe(401);
  });

  it('GET and PUT /api/settings/notifications manage user preferences', async () => {
    const user = await User.create({
      email: 'settings@test.com',
      passwordHash: 'hashed:pw',
      name: 'Settings User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());

    // GET
    const getRes = await dispatch(app, {
      method: 'GET',
      url: '/api/settings/notifications',
      headers: { cookie: `subsaver_token=${token}` },
    });
    expect(getRes.status).toBe(200);
    expect(getRes.body.emailRemindersEnabled).toBe(true);
    expect(getRes.body.reminderLeadDays).toBe(2);

    // PUT with valid lead days (7)
    const putRes = await dispatch(app, {
      method: 'PUT',
      url: '/api/settings/notifications',
      headers: { cookie: `subsaver_token=${token}` },
      body: { emailRemindersEnabled: false, reminderLeadDays: 7 },
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body.emailRemindersEnabled).toBe(false);
    expect(putRes.body.reminderLeadDays).toBe(7);

    // PUT rejects invalid lead days (e.g. 5 is not in [1, 2, 3, 7])
    const badRes = await dispatch(app, {
      method: 'PUT',
      url: '/api/settings/notifications',
      headers: { cookie: `subsaver_token=${token}` },
      body: { emailRemindersEnabled: true, reminderLeadDays: 5 },
    });
    expect(badRes.status).toBe(400);
  });

  it('POST /api/settings/notifications/test rate limits to 3 per hour per user', async () => {
    const user = await User.create({
      email: 'ratelimit@test.com',
      passwordHash: 'hashed:pw',
      name: 'Rate Limit User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    // Request 1: OK
    const res1 = await dispatch(app, {
      method: 'POST',
      url: '/api/settings/notifications/test',
      headers,
    });
    expect(res1.status).toBe(200);

    // Request 2: OK
    const res2 = await dispatch(app, {
      method: 'POST',
      url: '/api/settings/notifications/test',
      headers,
    });
    expect(res2.status).toBe(200);

    // Request 3: OK
    const res3 = await dispatch(app, {
      method: 'POST',
      url: '/api/settings/notifications/test',
      headers,
    });
    expect(res3.status).toBe(200);

    // Request 4: Blocked by 3/hour rate limit
    const res4 = await dispatch(app, {
      method: 'POST',
      url: '/api/settings/notifications/test',
      headers,
    });
    expect(res4.status).toBe(429);
    expect(res4.body.error).toContain('Too many test emails requested');
  });
});

// ── Extended Email System Tests ───────────────────────────────────────────

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 60));

describe('17. Welcome Email on Signup', () => {
  it('sends welcome email to newly registered user with name, 3 short lines and app link', async () => {
    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/signup',
      body: {
        name: 'Priya Sharma',
        email: 'priya@test.com',
        password: 'Password123!',
      },
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe('priya@test.com');

    await flushPromises();

    expect(sentEmails).toHaveLength(1);
    const email = sentEmails[0];
    expect(email.to).toBe('priya@test.com');
    expect(email.subject).toContain('Welcome to SubSaver');
    expect(email.text).toContain('Hi Priya Sharma,');
    expect(email.text).toContain('Add your subscriptions');
    expect(email.text).toContain('email you before each renewal');
    expect(email.text).toContain(env.APP_URL);
    expect(email.html).toContain('Hi <strong>Priya Sharma</strong>');
  });

  it('signup still succeeds when the mailer throws an error (fire-and-forget)', async () => {
    shouldFailSend = true;

    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/signup',
      body: {
        name: 'Failing Mailer',
        email: 'failing@test.com',
        password: 'Password123!',
      },
    });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('failing@test.com');
    const setCookie = res.headers['set-cookie'];
    expect(setCookie).toBeDefined();

    await flushPromises();
    // Mailer failed, but signup was completely unaffected
    shouldFailSend = false;
  });
});

describe('18. Subscription-Added Email Confirmation', () => {
  it('sends confirmation email on single POST /api/subscriptions', async () => {
    const user = await User.create({
      email: 'creator@test.com',
      passwordHash: 'hashed:pw',
      name: 'Creator User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers,
      body: {
        name: 'Disney+ Hotstar',
        amount: 299,
        billingCycle: 'monthly',
        nextRenewal: '2026-11-25',
        category: 'OTT',
        paymentMethod: 'UPI AutoPay',
      },
    });

    expect(res.status).toBe(201);
    await flushPromises();

    expect(sentEmails).toHaveLength(1);
    const email = sentEmails[0];
    expect(email.to).toBe('creator@test.com');
    expect(email.subject).toContain('Subscription Added: Disney+ Hotstar');
    expect(email.text).toContain('Disney+ Hotstar');
    expect(email.text).toContain('₹299');
    expect(email.text).toContain('monthly');
    expect(email.text).toContain('25 Nov 2026');
    expect(email.text).toContain('UPI AutoPay');
    expect(email.text).toContain('we will remind you 2 days before');
    expect(email.text).toContain('/api/email/unsubscribe?token=');
  });

  it('does NOT send added-email on PUT /api/subscriptions/:id edit', async () => {
    const user = await User.create({
      email: 'editor@test.com',
      passwordHash: 'hashed:pw',
      name: 'Editor User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-edit-1',
      name: 'Audible',
      amount: 199,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-30',
      category: 'Other',
      paymentMethod: 'Credit Card',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({ id: 'sub-edit-1', name: 'Audible', amount: 199 }),
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    const res = await dispatch(app, {
      method: 'PUT',
      url: '/api/subscriptions/sub-edit-1',
      headers,
      body: { amount: 249 },
    });

    expect(res.status).toBe(200);
    await flushPromises();
    expect(sentEmails).toHaveLength(0);
  });

  it('does NOT send added-email on POST /api/subscriptions/bulk import', async () => {
    const user = await User.create({
      email: 'bulker@test.com',
      passwordHash: 'hashed:pw',
      name: 'Bulker User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions/bulk',
      headers,
      body: {
        subscriptions: [
          {
            name: 'Import 1',
            amount: 100,
            billingCycle: 'monthly',
            nextRenewal: '2026-11-20',
            category: 'OTT',
            paymentMethod: 'Credit Card',
          },
          {
            name: 'Import 2',
            amount: 200,
            billingCycle: 'yearly',
            nextRenewal: '2026-12-01',
            category: 'Cloud',
            paymentMethod: 'Debit Card',
          },
        ],
      },
    });

    expect(res.status).toBe(200);
    await flushPromises();
    expect(sentEmails).toHaveLength(0);
  });

  it('delete + restore of the same id sends no second added-email', async () => {
    const user = await User.create({
      email: 'restore@test.com',
      passwordHash: 'hashed:pw',
      name: 'Restore User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    // 1. Create subscription with explicit client id
    const res1 = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers,
      body: {
        id: 'client-fixed-id-123',
        name: 'Prime Video',
        amount: 1499,
        billingCycle: 'yearly',
        nextRenewal: '2027-01-15',
        category: 'OTT',
        paymentMethod: 'Credit Card',
      },
    });
    expect(res1.status).toBe(201);
    await flushPromises();
    expect(sentEmails).toHaveLength(1);

    // 2. Delete subscription
    const res2 = await dispatch(app, {
      method: 'DELETE',
      url: '/api/subscriptions/client-fixed-id-123',
      headers,
    });
    expect(res2.status).toBe(200);

    // 3. Restore subscription (client re-creates with the same client id)
    const res3 = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers,
      body: {
        id: 'client-fixed-id-123',
        name: 'Prime Video',
        amount: 1499,
        billingCycle: 'yearly',
        nextRenewal: '2027-01-15',
        category: 'OTT',
        paymentMethod: 'Credit Card',
      },
    });
    expect(res3.status).toBe(201);
    await flushPromises();

    // Still only 1 email sent ever for this subscription id!
    expect(sentEmails).toHaveLength(1);
  });

  it('added-email within lead window writes reminder log row so job sends nothing extra', async () => {
    const today = todayIST();
    const tomorrow = addDays(today, 1);
    const user = await User.create({
      email: 'leadwindow@test.com',
      passwordHash: 'hashed:pw',
      name: 'Lead Window User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers,
      body: {
        id: 'sub-immediate-due',
        name: 'Immediate Service',
        amount: 499,
        billingCycle: 'monthly',
        nextRenewal: tomorrow,
        category: 'Cloud',
        paymentMethod: 'UPI AutoPay',
      },
    });

    expect(res.status).toBe(201);
    await flushPromises();

    // Added email sent
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].text).toContain('renews in 1 day');

    // ReminderLog row was recorded
    expect(logsDb.some(l => l.subscriptionId === 'sub-immediate-due' && l.renewalDate === tomorrow)).toBe(true);

    // Run reminder job: must send nothing extra because it was already logged
    const jobResult = await runReminderJob();
    expect(jobResult.emailsSent).toBe(0);
    expect(sentEmails).toHaveLength(1); // total emails still 1
  });

  it('rate cap of 10 added-emails per hour per user silently skips over the cap', async () => {
    const user = await User.create({
      email: 'speed@test.com',
      passwordHash: 'hashed:pw',
      name: 'Speed User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    // Create 10 subscriptions sequentially
    for (let i = 1; i <= 10; i++) {
      const res = await dispatch(app, {
        method: 'POST',
        url: '/api/subscriptions',
        headers,
        body: {
          id: `speed-sub-${i}`,
          name: `Speed Sub ${i}`,
          amount: 100 + i,
          billingCycle: 'monthly',
          nextRenewal: '2026-12-01',
          category: 'Other',
          paymentMethod: 'Credit Card',
        },
      });
      expect(res.status).toBe(201);
    }

    await flushPromises();
    expect(sentEmails).toHaveLength(10);

    // 11th subscription in the same hour: created successfully but email skipped
    const res11 = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers,
      body: {
        id: 'speed-sub-11',
        name: 'Speed Sub 11',
        amount: 999,
        billingCycle: 'monthly',
        nextRenewal: '2026-12-01',
        category: 'Other',
        paymentMethod: 'Credit Card',
      },
    });
    expect(res11.status).toBe(201);
    await flushPromises();

    // Still exactly 10 emails sent
    expect(sentEmails).toHaveLength(10);
  });

  it('reminders disabled means no added-email and no reminder email', async () => {
    const now = new Date('2026-11-15T06:00:00Z');
    const user = await User.create({
      email: 'noremind@test.com',
      passwordHash: 'hashed:pw',
      name: 'No Remind User',
      emailRemindersEnabled: false,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers,
      body: {
        id: 'sub-no-remind',
        name: 'Secret Service',
        amount: 500,
        billingCycle: 'monthly',
        nextRenewal: '2026-11-16',
        category: 'Other',
        paymentMethod: 'Credit Card',
      },
    });
    expect(res.status).toBe(201);
    await flushPromises();

    // No added email
    expect(sentEmails).toHaveLength(0);

    // Run job: no reminder email
    const jobResult = await runReminderJob({ now });
    expect(jobResult.emailsSent).toBe(0);
    expect(sentEmails).toHaveLength(0);
  });

  it('free trial added-email states trial end date is first charge day', async () => {
    const user = await User.create({
      email: 'trialuser@test.com',
      passwordHash: 'hashed:pw',
      name: 'Trial User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers,
      body: {
        id: 'sub-trial-added',
        name: 'Apple TV+ Trial',
        amount: 99,
        billingCycle: 'monthly',
        nextRenewal: '2026-12-01',
        category: 'OTT',
        paymentMethod: 'Credit Card',
        isFreeTrial: true,
        trialEndDate: '2026-11-28',
        conversionAmount: 99,
      },
    });

    expect(res.status).toBe(201);
    await flushPromises();

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].text).toContain('Trial end date 28 Nov 2026 is the first charge day');
    expect(sentEmails[0].html).toContain('The trial end date');
  });

  it('escapes malicious HTML in subscription name on added-email', async () => {
    const user = await User.create({
      email: 'xss2@test.com',
      passwordHash: 'hashed:pw',
      name: 'XSS Target',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const token = makeJwt(user._id.toString());
    const headers = { cookie: `subsaver_token=${token}` };

    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers,
      body: {
        id: 'sub-xss-added',
        name: '<script>alert(1)</script>',
        amount: 199,
        billingCycle: 'monthly',
        nextRenewal: '2026-12-15',
        category: 'Other',
        paymentMethod: 'Credit Card',
      },
    });

    expect(res.status).toBe(201);
    await flushPromises();

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].html).not.toContain('<script>alert(1)</script>');
    expect(sentEmails[0].html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('19. Reminder Job Catch-Up Window', () => {
  it('job sends for 2, 1 and 0 days left but not for 3', async () => {
    // Today: 2026-11-15
    const now = new Date('2026-11-15T06:00:00Z');
    const user = await User.create({
      email: 'window@test.com',
      passwordHash: 'hashed:pw',
      name: 'Window User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };

    // Sub 3 days away: 2026-11-18 (daysAway = 3 > leadDays 2) -> should NOT be included
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-3days',
      name: 'Sub 3 Days',
      amount: 300,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-18',
      category: 'OTT',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    // Sub 2 days away: 2026-11-17 (daysAway = 2) -> included
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-2days',
      name: 'Sub 2 Days',
      amount: 200,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-17',
      category: 'Music',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    // Sub 1 day away: 2026-11-16 (daysAway = 1) -> included
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-1day',
      name: 'Sub 1 Day',
      amount: 100,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-16',
      category: 'Cloud',
      paymentMethod: 'UPI AutoPay',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    // Sub 0 days away (today): 2026-11-15 (daysAway = 0) -> included
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-0days',
      name: 'Sub 0 Days',
      amount: 50,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-15',
      category: 'Other',
      paymentMethod: 'Credit Card',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    const result = await runReminderJob({ now });
    expect(result.emailsSent).toBe(1);
    expect(sentEmails).toHaveLength(1);

    const email = sentEmails[0];
    // Sub 2, 1, 0 are present
    expect(email.text).toContain('Sub 2 Days');
    expect(email.text).toContain('Sub 1 Day');
    expect(email.text).toContain('Sub 0 Days');
    // Sub 3 is NOT present
    expect(email.text).not.toContain('Sub 3 Days');
  });

  it('a missed day is caught up on the next run', async () => {
    const user = await User.create({
      email: 'missed@test.com',
      passwordHash: 'hashed:pw',
      name: 'Missed User',
      emailRemindersEnabled: true,
      reminderLeadDays: 2,
    });

    const userId = { toString: () => user._id.toString() };
    subsDb.push({
      _id: makeId(),
      userId,
      id: 'sub-catchup',
      name: 'Catchup Pass',
      amount: 599,
      billingCycle: 'monthly',
      nextRenewal: '2026-11-16', // exactly 2 days from Nov 14
      category: 'Gym',
      paymentMethod: 'Debit Card',
      notes: '',
      rarelyUsed: false,
      isFreeTrial: false,
      trialEndDate: '',
      conversionAmount: 0,
      yearlyPlanPrice: 0,
      shareCount: 1,
      toJSON: () => ({}),
    });

    // Assume 2026-11-14 was missed completely.
    // Now running on 2026-11-15 (1 day before renewal)
    const nextDay = new Date('2026-11-15T06:00:00Z');
    const result = await runReminderJob({ now: nextDay });

    expect(result.emailsSent).toBe(1);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].text).toContain('Catchup Pass');
    expect(sentEmails[0].text).toContain('16 Nov 2026');
  });
});

describe('20. Scheduler & IST Timing Helper', () => {
  it('isAfter9AMIST accurately checks 09:00 boundary in Asia/Kolkata', async () => {
    const { isAfter9AMIST } = await import('../src/jobs/scheduler.js');

    // 03:29:59 UTC is 08:59:59 IST -> before 09:00
    const before9 = new Date('2026-11-15T03:29:59Z');
    expect(isAfter9AMIST(before9)).toBe(false);

    // 03:30:00 UTC is 09:00:00 IST -> at 09:00
    const exactly9 = new Date('2026-11-15T03:30:00Z');
    expect(isAfter9AMIST(exactly9)).toBe(true);

    // 03:30:01 UTC is 09:00:01 IST -> after 09:00
    const after9 = new Date('2026-11-15T03:30:01Z');
    expect(isAfter9AMIST(after9)).toBe(true);

    // 14:00:00 UTC is 19:30:00 IST -> well after 09:00
    const evening = new Date('2026-11-15T14:00:00Z');
    expect(isAfter9AMIST(evening)).toBe(true);
  });
});
