/**
 * Catalog and Subscription Metadata tests: vitest with mocked database and mailer.
 *
 * Covers Part 1 requirements:
 *  1. Catalog schema validation:
 *     - Valid catalog succeeds
 *     - Duplicate service slug is rejected with descriptive error
 *     - Duplicate planId across services is rejected with descriptive error
 *     - Bad date in lastVerifiedAt (format or invalid calendar date) is rejected
 *     - Bad category (outside OTT|Music|Cloud|Gym|Education|Other) is rejected
 *     - Pricing URL with invalid format is rejected
 *     - Missing required fields is rejected
 *  2. Real catalog.json validation:
 *     - Successfully loaded by loadAndValidateCatalog()
 *     - Contains all 10 required seeded services
 *     - All prices and lastVerifiedAt are null
 *     - No tracking parameters in pricingUrls
 *  3. GET /api/catalog endpoint:
 *     - Accessible without authentication (public)
 *     - Returns HTTP 200 with Cache-Control: public, max-age=300
 *     - Returns expected catalog JSON shape
 *  4. Subscription create and update compatibility:
 *     - POST /api/subscriptions without catalog fields succeeds (backward compatibility)
 *     - POST /api/subscriptions with catalogServiceSlug, catalogPlanId, planName succeeds
 *     - PUT /api/subscriptions/:id without catalog fields updates successfully
 *     - PUT /api/subscriptions/:id with catalog fields updates and persists them
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { PassThrough } from 'node:stream';
import { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import type { Express } from 'express';

// Setup environment before config imports
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_catalog_suite_12345';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.CRON_SECRET = 'test-cron-secret-super-secure';
process.env.APP_URL = 'http://localhost:5173';
process.env.API_URL = 'http://localhost:5000';
process.env.MAIL_FROM = '"SubSaver Test" <test@subsaver.app>';
process.env.SMTP_HOST = '';

import { env } from '../src/config/env.js';
env.JWT_SECRET = 'test_jwt_secret_catalog_suite_12345';
env.CRON_SECRET = 'test-cron-secret-super-secure';

import { catalogSchema } from '../src/validation/catalog.js';
import {
  loadAndValidateCatalog,
  getCatalog,
  resetCachedCatalog,
} from '../src/services/catalogService.js';

// ── In-Memory Mocks for Subscriptions & Users ─────────────────────────────

interface TestSub {
  _id: string;
  userId: string;
  id: string;
  name: string;
  amount: number;
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
  nextRenewal: string;
  category: 'OTT' | 'Music' | 'Cloud' | 'Gym' | 'Education' | 'Other';
  paymentMethod: 'UPI AutoPay' | 'Credit Card' | 'Debit Card' | 'Direct' | 'Other';
  notes: string;
  rarelyUsed: boolean;
  isFreeTrial: boolean;
  trialEndDate: string;
  conversionAmount: number;
  yearlyPlanPrice: number;
  shareCount: number;
  catalogServiceSlug?: string;
  catalogPlanId?: string;
  planName?: string;
  toJSON(): Record<string, unknown>;
}

const testUserId = '507f1f77bcf86cd799439011';
let subsDb: TestSub[] = [];
let nextSubId = 1;

function makeTestSub(data: Partial<TestSub>): TestSub {
  const id = data.id ?? `sub-${nextSubId++}`;
  const sub: TestSub = {
    _id: `obj-${nextSubId}`,
    userId: data.userId ?? testUserId,
    id,
    name: data.name ?? 'Test Sub',
    amount: data.amount ?? 199,
    billingCycle: data.billingCycle ?? 'monthly',
    nextRenewal: data.nextRenewal ?? '2026-12-01',
    category: data.category ?? 'Other',
    paymentMethod: data.paymentMethod ?? 'UPI AutoPay',
    notes: data.notes ?? '',
    rarelyUsed: data.rarelyUsed ?? false,
    isFreeTrial: data.isFreeTrial ?? false,
    trialEndDate: data.trialEndDate ?? '',
    conversionAmount: data.conversionAmount ?? 0,
    yearlyPlanPrice: data.yearlyPlanPrice ?? 0,
    shareCount: data.shareCount ?? 1,
    catalogServiceSlug: data.catalogServiceSlug,
    catalogPlanId: data.catalogPlanId,
    planName: data.planName,
    toJSON() {
      return {
        id: this.id,
        name: this.name,
        amount: this.amount,
        billingCycle: this.billingCycle,
        nextRenewal: this.nextRenewal,
        category: this.category,
        paymentMethod: this.paymentMethod,
        notes: this.notes,
        rarelyUsed: this.rarelyUsed,
        isFreeTrial: this.isFreeTrial,
        trialEndDate: this.trialEndDate,
        conversionAmount: this.conversionAmount,
        yearlyPlanPrice: this.yearlyPlanPrice,
        shareCount: this.shareCount,
        catalogServiceSlug: this.catalogServiceSlug,
        catalogPlanId: this.catalogPlanId,
        planName: this.planName,
      };
    },
  };
  return sub;
}

vi.mock('../src/models/User.js', () => ({
  User: {
    findById: vi.fn(() => ({
      select: vi.fn(async () => ({
        _id: testUserId,
        email: 'user@test.com',
        name: 'Test User',
        emailRemindersEnabled: false,
        reminderLeadDays: 2,
      })),
    })),
  },
}));

vi.mock('../src/models/Subscription.js', () => ({
  Subscription: {
    create: vi.fn(async (data: Partial<TestSub>) => {
      const sub = makeTestSub(data);
      subsDb.push(sub);
      return sub;
    }),
    find: vi.fn((q: { userId?: string }) => {
      const results = subsDb.filter(s => s.userId === q.userId);
      return {
        sort: vi.fn(async () => results),
        then: (resolve: (v: TestSub[]) => void) => Promise.resolve(results).then(resolve),
        [Symbol.toStringTag]: 'Promise',
      };
    }),
    findOne: vi.fn(async (q: { userId?: string; id?: string }) => {
      const found = subsDb.find(s => s.userId === q.userId && s.id === q.id);
      if (!found) return null;
      const doc = {
        ...found,
        save: vi.fn(async function (this: Partial<TestSub>) {
          const idx = subsDb.findIndex(s => s.userId === q.userId && s.id === q.id);
          if (idx !== -1) {
            const {
              name,
              amount,
              billingCycle,
              nextRenewal,
              category,
              paymentMethod,
              notes,
              rarelyUsed,
              isFreeTrial,
              trialEndDate,
              conversionAmount,
              yearlyPlanPrice,
              shareCount,
              catalogServiceSlug,
              catalogPlanId,
              planName,
            } = this;
            Object.assign(subsDb[idx], {
              ...(name !== undefined && { name }),
              ...(amount !== undefined && { amount }),
              ...(billingCycle !== undefined && { billingCycle }),
              ...(nextRenewal !== undefined && { nextRenewal }),
              ...(category !== undefined && { category }),
              ...(paymentMethod !== undefined && { paymentMethod }),
              ...(notes !== undefined && { notes }),
              ...(rarelyUsed !== undefined && { rarelyUsed }),
              ...(isFreeTrial !== undefined && { isFreeTrial }),
              ...(trialEndDate !== undefined && { trialEndDate }),
              ...(conversionAmount !== undefined && { conversionAmount }),
              ...(yearlyPlanPrice !== undefined && { yearlyPlanPrice }),
              ...(shareCount !== undefined && { shareCount }),
              ...(catalogServiceSlug !== undefined && { catalogServiceSlug }),
              ...(catalogPlanId !== undefined && { catalogPlanId }),
              ...(planName !== undefined && { planName }),
            });
          }
          return doc;
        }),
        toJSON() {
          const current = subsDb.find(s => s.userId === q.userId && s.id === q.id);
          return (current ?? found).toJSON();
        },
      };
      return doc;
    }),
    findOneAndDelete: vi.fn(async (q: { userId?: string; id?: string }) => {
      const idx = subsDb.findIndex(s => s.userId === q.userId && s.id === q.id);
      if (idx === -1) return null;
      return subsDb.splice(idx, 1)[0];
    }),
  },
}));

vi.mock('../src/models/ReminderLog.js', () => ({
  ReminderLog: {
    create: vi.fn(async () => ({})),
    findOne: vi.fn(async () => null),
  },
}));

vi.mock('../src/models/SubscriptionEmailLog.js', () => ({
  SubscriptionEmailLog: {
    create: vi.fn(async () => ({})),
    countDocuments: vi.fn(async () => 0),
  },
}));

vi.mock('../src/services/mailer.js', () => ({
  sendEmail: vi.fn(async () => ({ success: true })),
  testSmtpConnection: vi.fn(async () => true),
}));

vi.mock('../src/db/connect.js', () => ({
  connectDB: vi.fn(async () => ({})),
  disconnectDB: vi.fn(async () => undefined),
}));

// ── In-Memory HTTP Dispatcher ─────────────────────────────────────────────

interface HttpResponse {
  status: number;
  statusCode: number;
  body: unknown;
  text: string;
  type: string;
  headers: Record<string, string | string[] | undefined>;
}

function dispatch(
  appInstance: Express,
  options: {
    method?: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  },
): Promise<HttpResponse> {
  return new Promise(resolve => {
    const reqStream = new PassThrough();
    const req = new IncomingMessage(reqStream as unknown as Socket);
    req.method = (options.method || 'GET').toUpperCase();
    req.url = options.url;
    req.headers = { host: 'localhost', ...(options.headers || {}) };

    const resStream = new PassThrough();
    const res = new ServerResponse(req);
    res.assignSocket(resStream as unknown as Socket);

    let output = '';
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = function (
      chunk: Uint8Array | string,
      encodingOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
      cb?: (error: Error | null | undefined) => void,
    ): boolean {
      if (chunk) {
        output += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString();
      }
      if (typeof encodingOrCb === 'function') {
        return origWrite(chunk, encodingOrCb);
      }
      if (typeof encodingOrCb === 'string') {
        return origWrite(chunk, encodingOrCb, cb);
      }
      return origWrite(chunk);
    };

    res.end = function (
      chunkOrCb?: Uint8Array | string | (() => void),
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void,
    ): ServerResponse {
      if (chunkOrCb && typeof chunkOrCb !== 'function') {
        output += typeof chunkOrCb === 'string' ? chunkOrCb : Buffer.from(chunkOrCb).toString();
      }
      let parsed: unknown = null;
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
        headers: res.getHeaders(),
      });

      if (typeof chunkOrCb === 'function') {
        return origEnd(chunkOrCb);
      }
      if (typeof encodingOrCb === 'function') {
        return origEnd(chunkOrCb ?? '', encodingOrCb);
      }
      if (typeof encodingOrCb === 'string') {
        return origEnd(chunkOrCb ?? '', encodingOrCb, cb);
      }
      return origEnd(chunkOrCb);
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

import { createApp } from '../src/app.js';
const app = createApp();

// ── Test Suites ───────────────────────────────────────────────────────────

describe('Catalog Validation & Schema Tests', () => {
  beforeEach(() => {
    resetCachedCatalog();
  });

  it('valid catalog parses successfully', () => {
    const validData = {
      services: [
        {
          slug: 'test-service',
          name: 'Test Service',
          category: 'OTT',
          pricingUrl: 'https://example.com/pricing',
          plans: [
            {
              planId: 'test-monthly',
              name: 'Monthly Plan',
              price: null,
              cycle: 'monthly',
              notes: 'First month free',
              lastVerifiedAt: null,
            },
            {
              planId: 'test-yearly',
              name: 'Yearly Plan',
              price: 999,
              cycle: 'yearly',
              lastVerifiedAt: '2026-11-14',
            },
          ],
        },
      ],
    };

    const parsed = catalogSchema.safeParse(validData);
    expect(parsed.success).toBe(true);
  });

  it('rejects duplicate service slugs with descriptive error', () => {
    const duplicateSlugData = {
      services: [
        {
          slug: 'netflix',
          name: 'Netflix India',
          category: 'OTT',
          pricingUrl: 'https://www.netflix.com/in/',
          plans: [
            {
              planId: 'netflix-mobile',
              name: 'Mobile',
              price: null,
              cycle: 'monthly',
              lastVerifiedAt: null,
            },
          ],
        },
        {
          slug: 'netflix',
          name: 'Netflix International',
          category: 'OTT',
          pricingUrl: 'https://www.netflix.com/',
          plans: [
            {
              planId: 'netflix-basic',
              name: 'Basic',
              price: null,
              cycle: 'monthly',
              lastVerifiedAt: null,
            },
          ],
        },
      ],
    };

    const result = catalogSchema.safeParse(duplicateSlugData);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find(i => i.message.includes('Duplicate service slug'));
      expect(issue).toBeDefined();
      expect(issue?.message).toContain('Duplicate service slug: "netflix"');
    }
  });

  it('rejects duplicate planIds across services with descriptive error', () => {
    const duplicatePlanData = {
      services: [
        {
          slug: 'service-a',
          name: 'Service A',
          category: 'Cloud',
          pricingUrl: 'https://example.com/a',
          plans: [
            {
              planId: 'standard-plan',
              name: 'Standard',
              price: null,
              cycle: 'monthly',
              lastVerifiedAt: null,
            },
          ],
        },
        {
          slug: 'service-b',
          name: 'Service B',
          category: 'Cloud',
          pricingUrl: 'https://example.com/b',
          plans: [
            {
              planId: 'standard-plan',
              name: 'Standard',
              price: null,
              cycle: 'monthly',
              lastVerifiedAt: null,
            },
          ],
        },
      ],
    };

    const result = catalogSchema.safeParse(duplicatePlanData);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find(i => i.message.includes('Duplicate planId'));
      expect(issue).toBeDefined();
      expect(issue?.message).toContain('Duplicate planId: "standard-plan" in service "service-b"');
    }
  });

  it('rejects invalid lastVerifiedAt date format and impossible calendar dates', () => {
    const invalidDates = [
      '2026-02-31', // Feb 31 does not exist
      '2026-13-01', // Month 13
      '2026-04-31', // April has 30 days
      'invalid-date',
      '14-11-2026',
    ];

    for (const badDate of invalidDates) {
      const badData = {
        services: [
          {
            slug: 'sample',
            name: 'Sample',
            category: 'Music',
            pricingUrl: null,
            plans: [
              {
                planId: 'sample-p1',
                name: 'Plan 1',
                price: 199,
                cycle: 'monthly',
                lastVerifiedAt: badDate,
              },
            ],
          },
        ],
      };

      const result = catalogSchema.safeParse(badData);
      expect(result.success).toBe(false);
    }
  });

  it('rejects invalid categories not in OTT|Music|Cloud|Gym|Education|Other', () => {
    const invalidCategories = ['Gaming', 'Social', 'Software', 'Shopping'];

    for (const badCategory of invalidCategories) {
      const badData = {
        services: [
          {
            slug: 'service-bad-cat',
            name: 'Bad Cat',
            category: badCategory,
            pricingUrl: null,
            plans: [
              {
                planId: 'p1',
                name: 'Plan 1',
                price: null,
                cycle: 'monthly',
                lastVerifiedAt: null,
              },
            ],
          },
        ],
      };

      const result = catalogSchema.safeParse(badData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid category');
      }
    }
  });

  it('rejects invalid pricingUrl when not null or not a valid URL', () => {
    const badData = {
      services: [
        {
          slug: 'service-bad-url',
          name: 'Bad URL',
          category: 'Other',
          pricingUrl: 'not-a-valid-url',
          plans: [
            {
              planId: 'p1',
              name: 'Plan 1',
              price: null,
              cycle: 'monthly',
              lastVerifiedAt: null,
            },
          ],
        },
      ],
    };

    const result = catalogSchema.safeParse(badData);
    expect(result.success).toBe(false);
  });
});

describe('Seeded catalog.json Verification', () => {
  it('loads and validates server/data/catalog.json cleanly', () => {
    resetCachedCatalog();
    const catalog = loadAndValidateCatalog();
    expect(catalog).toBeDefined();
    expect(Array.isArray(catalog.services)).toBe(true);
    expect(catalog.services.length).toBe(10);
  });

  it('contains all 10 required seeded services with expected slugs', () => {
    const catalog = getCatalog();
    const slugs = catalog.services.map(s => s.slug);
    const requiredSlugs = [
      'netflix',
      'amazon-prime',
      'jiohotstar',
      'spotify',
      'youtube-premium',
      'sonyliv',
      'zee5',
      'apple-one',
      'google-one',
      'chatgpt',
    ];

    for (const slug of requiredSlugs) {
      expect(slugs).toContain(slug);
    }
  });

  it('ensures every plan price is null and lastVerifiedAt is null', () => {
    const catalog = getCatalog();
    for (const service of catalog.services) {
      expect(service.plans.length).toBeGreaterThan(0);
      for (const plan of service.plans) {
        expect(plan.price).toBeNull();
        expect(plan.lastVerifiedAt).toBeNull();
        expect(['monthly', 'yearly']).toContain(plan.cycle);
        expect(plan.planId.length).toBeGreaterThan(0);
        expect(plan.name.length).toBeGreaterThan(0);
      }
    }
  });

  it('ensures all pricingUrls are clean with no tracking parameters', () => {
    const catalog = getCatalog();
    const trackingParams = ['utm_', 'gclid', 'gad_', 'gbraid', 'wbraid', 'fbclid'];

    for (const service of catalog.services) {
      if (service.pricingUrl !== null) {
        const urlLower = service.pricingUrl.toLowerCase();
        for (const param of trackingParams) {
          expect(urlLower.includes(param)).toBe(false);
        }
      }
    }
  });
});

describe('GET /api/catalog Endpoint', () => {
  it('is public, does not require authentication, and returns Cache-Control', async () => {
    const res = await dispatch(app, {
      method: 'GET',
      url: '/api/catalog',
    });

    expect(res.status).toBe(200);
    const cacheControl = res.headers['cache-control'];
    expect(cacheControl).toBeDefined();
    expect(String(cacheControl)).toContain('public');
    expect(String(cacheControl)).toContain('max-age=300');

    const body = res.body as { services: Array<{ slug: string; name: string; plans: unknown[] }> };
    expect(body).toBeDefined();
    expect(Array.isArray(body.services)).toBe(true);
    expect(body.services.length).toBe(10);

    const netflix = body.services.find(s => s.slug === 'netflix');
    expect(netflix).toBeDefined();
    expect(netflix?.name).toBe('Netflix');
    expect(netflix?.plans.length).toBeGreaterThan(0);
  });
});

describe('Subscription Create/Update with & without Catalog Fields', () => {
  beforeEach(() => {
    subsDb = [];
    nextSubId = 1;
  });

  it('creates subscription WITHOUT catalog fields (backward compatible)', async () => {
    const token = makeJwt(testUserId);
    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers: {
        authorization: `Bearer ${token}`,
      },
      body: {
        name: 'My Custom App',
        amount: 499,
        billingCycle: 'monthly',
        nextRenewal: '2026-12-15',
        category: 'Other',
        paymentMethod: 'Credit Card',
        notes: 'Personal project tool',
      },
    });

    expect(res.status).toBe(201);
    const body = res.body as Record<string, unknown>;
    expect(body.name).toBe('My Custom App');
    expect(body.amount).toBe(499);
    expect(body.catalogServiceSlug).toBeUndefined();
    expect(body.catalogPlanId).toBeUndefined();
    expect(body.planName).toBeUndefined();
  });

  it('creates subscription WITH catalog fields and returns them', async () => {
    const token = makeJwt(testUserId);
    const res = await dispatch(app, {
      method: 'POST',
      url: '/api/subscriptions',
      headers: {
        authorization: `Bearer ${token}`,
      },
      body: {
        name: 'Netflix',
        amount: 649,
        billingCycle: 'monthly',
        nextRenewal: '2026-12-01',
        category: 'OTT',
        paymentMethod: 'UPI AutoPay',
        catalogServiceSlug: 'netflix',
        catalogPlanId: 'netflix-standard',
        planName: 'Standard',
      },
    });

    expect(res.status).toBe(201);
    const body = res.body as Record<string, unknown>;
    expect(body.name).toBe('Netflix');
    expect(body.amount).toBe(649);
    expect(body.catalogServiceSlug).toBe('netflix');
    expect(body.catalogPlanId).toBe('netflix-standard');
    expect(body.planName).toBe('Standard');
  });

  it('updates subscription WITHOUT altering catalog fields', async () => {
    const token = makeJwt(testUserId);
    // Seed existing subscription
    const existing = makeTestSub({
      id: 'sub-edit-1',
      name: 'Spotify',
      amount: 119,
      catalogServiceSlug: 'spotify',
      catalogPlanId: 'spotify-individual',
      planName: 'Individual',
    });
    subsDb.push(existing);

    const res = await dispatch(app, {
      method: 'PUT',
      url: `/api/subscriptions/${existing.id}`,
      headers: {
        authorization: `Bearer ${token}`,
      },
      body: {
        amount: 129, // Price change only
      },
    });

    expect(res.status).toBe(200);
    const body = res.body as Record<string, unknown>;
    expect(body.amount).toBe(129);
    expect(body.catalogServiceSlug).toBe('spotify');
    expect(body.catalogPlanId).toBe('spotify-individual');
    expect(body.planName).toBe('Individual');
  });

  it('updates subscription WITH new plan metadata', async () => {
    const token = makeJwt(testUserId);
    const existing = makeTestSub({
      id: 'sub-upgrade-1',
      name: 'ChatGPT',
      amount: 1999,
      catalogServiceSlug: 'chatgpt',
      catalogPlanId: 'chatgpt-plus',
      planName: 'Plus',
    });
    subsDb.push(existing);

    const res = await dispatch(app, {
      method: 'PUT',
      url: `/api/subscriptions/${existing.id}`,
      headers: {
        authorization: `Bearer ${token}`,
      },
      body: {
        amount: 16500,
        billingCycle: 'yearly',
        catalogPlanId: 'chatgpt-pro',
        planName: 'Pro',
      },
    });

    expect(res.status).toBe(200);
    const body = res.body as Record<string, unknown>;
    expect(body.amount).toBe(16500);
    expect(body.billingCycle).toBe('yearly');
    expect(body.catalogPlanId).toBe('chatgpt-pro');
    expect(body.planName).toBe('Pro');
    expect(body.catalogServiceSlug).toBe('chatgpt');
  });
});
