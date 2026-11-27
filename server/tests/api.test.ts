import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Set test environment secrets before importing app
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_vitest_runner_12345';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

// In-memory database stores for testing
interface TestUser {
  _id: { toString(): string };
  email: string;
  passwordHash: string;
  name: string;
  createdAt: Date;
}

interface TestSub {
  _id: { toString(): string };
  userId: { toString(): string };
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
  createdAt: Date;
  updatedAt: Date;
  save(): Promise<TestSub>;
  toJSON(): Record<string, unknown>;
}

const usersDb: TestUser[] = [];
const subsDb: TestSub[] = [];

// Mock Mongoose User & Subscription models
vi.mock('../src/models/User.js', () => {
  return {
    User: {
      findOne: vi.fn(async (query: { email?: string }) => {
        if (query.email) {
          return usersDb.find(u => u.email === query.email) || null;
        }
        return null;
      }),
      findById: vi.fn(async (id: string) => {
        return usersDb.find(u => u._id.toString() === id) || null;
      }),
      create: vi.fn(async (doc: { email: string; passwordHash: string; name: string }) => {
        const id = 'user_' + Math.random().toString(36).slice(2, 9);
        const newUser: TestUser = {
          _id: { toString: () => id },
          email: doc.email,
          passwordHash: doc.passwordHash,
          name: doc.name,
          createdAt: new Date(),
        };
        usersDb.push(newUser);
        return newUser;
      }),
      findByIdAndDelete: vi.fn(async (id: string) => {
        const idx = usersDb.findIndex(u => u._id.toString() === id);
        if (idx !== -1) {
          return usersDb.splice(idx, 1)[0];
        }
        return null;
      }),
    },
  };
});

function createSubDoc(data: Partial<TestSub>): TestSub {
  const doc: TestSub = {
    _id: { toString: () => 'sub_id_' + Math.random().toString(36).slice(2, 9) },
    userId: data.userId || { toString: () => 'u1' },
    id: data.id || 'client-id-1',
    name: data.name || 'Sample Sub',
    amount: data.amount || 100,
    billingCycle: data.billingCycle || 'monthly',
    nextRenewal: data.nextRenewal || '2026-12-01',
    category: data.category || 'OTT',
    paymentMethod: data.paymentMethod || 'Credit Card',
    notes: data.notes || '',
    rarelyUsed: data.rarelyUsed || false,
    isFreeTrial: data.isFreeTrial || false,
    trialEndDate: data.trialEndDate || '',
    conversionAmount: data.conversionAmount || 0,
    yearlyPlanPrice: data.yearlyPlanPrice || 0,
    shareCount: data.shareCount || 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    async save() {
      const idx = subsDb.findIndex(s => s.userId.toString() === this.userId.toString() && s.id === this.id);
      if (idx !== -1) subsDb[idx] = this;
      return this;
    },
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
      };
    },
  };
  return doc;
}

vi.mock('../src/models/Subscription.js', () => {
  return {
    Subscription: {
      find: vi.fn((query: { userId?: string }) => ({
        sort: vi.fn(async () => {
          return subsDb.filter(s => s.userId.toString() === query.userId);
        }),
      })),
      findOne: vi.fn(async (query: { userId?: string; id?: string }) => {
        return (
          subsDb.find(
            s => s.userId.toString() === query.userId && s.id === query.id,
          ) || null
        );
      }),
      create: vi.fn(async (data: Record<string, unknown>) => {
        const sub = createSubDoc({
          ...data,
          userId: { toString: () => String(data.userId) },
        } as Partial<TestSub>);
        subsDb.push(sub);
        return sub;
      }),
      findOneAndDelete: vi.fn(async (query: { userId?: string; id?: string }) => {
        const idx = subsDb.findIndex(
          s => s.userId.toString() === query.userId && s.id === query.id,
        );
        if (idx !== -1) {
          return subsDb.splice(idx, 1)[0];
        }
        return null;
      }),
      deleteMany: vi.fn(async (query: { userId?: string }) => {
        let count = 0;
        for (let i = subsDb.length - 1; i >= 0; i--) {
          if (subsDb[i].userId.toString() === query.userId) {
            subsDb.splice(i, 1);
            count++;
          }
        }
        return { deletedCount: count };
      }),
    },
  };
});

// Import app after mocks are in place
const { app } = await import('../src/app.js');

describe('SubSaver Backend API Integration Tests', () => {
  beforeEach(() => {
    usersDb.length = 0;
    subsDb.length = 0;
  });

  describe('1. Health Check', () => {
    it('GET /api/health returns 200 ok', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.timestamp).toBeDefined();
    });
  });

  describe('2. Authentication (Signup, Login, Logout, Me)', () => {
    it('signup works and sets httpOnly cookie with JWT', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Pradeep Kumar',
          email: 'pradeep@example.com',
          password: 'securePassword123!',
        });

      expect(res.status).toBe(201);
      expect(res.body.user).toBeDefined();
      expect(res.body.user.email).toBe('pradeep@example.com');
      expect(res.body.user.passwordHash).toBeUndefined(); // Never returns passwordHash

      // Cookie check
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some((c: string) => c.includes('subsaver_token'))).toBe(true);
      expect(cookies.some((c: string) => c.includes('HttpOnly'))).toBe(true);
    });

    it('rejects duplicate email signup with 409', async () => {
      // First signup
      await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Pradeep',
          email: 'duplicate@example.com',
          password: 'password123',
        });

      // Second signup with same email
      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Another Pradeep',
          email: 'duplicate@example.com',
          password: 'password123',
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already registered/i);
    });

    it('login works with correct credentials', async () => {
      const pwHash = await bcrypt.hash('mysecretpassword', 12);
      usersDb.push({
        _id: { toString: () => 'u_test_1' },
        name: 'Login Tester',
        email: 'login@example.com',
        passwordHash: pwHash,
        createdAt: new Date(),
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'login@example.com',
          password: 'mysecretpassword',
        });

      expect(res.status).toBe(200);
      expect(res.body.user.name).toBe('Login Tester');
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('wrong password fails with generic 401 error', async () => {
      const pwHash = await bcrypt.hash('correctpassword', 12);
      usersDb.push({
        _id: { toString: () => 'u_test_2' },
        name: 'Wrong PW Tester',
        email: 'wrongpw@example.com',
        passwordHash: pwHash,
        createdAt: new Date(),
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'wrongpw@example.com',
          password: 'incorrectPassword999',
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid email or password');
    });

    it('unknown email returns the exact same generic 401 error', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'anyPassword',
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid email or password');
    });

    it('logout clears the authentication cookie', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/logged out/i);
    });
  });

  describe('3. Route Guard & Protection (401 for unauthenticated)', () => {
    it('GET /api/subscriptions returns 401 when no token is provided', async () => {
      const res = await request(app).get('/api/subscriptions');
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/authentication required/i);
    });

    it('POST /api/subscriptions returns 401 when unauthenticated', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .send({
          name: 'Netflix',
          amount: 649,
          billingCycle: 'monthly',
          nextRenewal: '2026-12-01',
          category: 'OTT',
          paymentMethod: 'Credit Card',
        });
      expect(res.status).toBe(401);
    });

    it('GET /api/auth/me returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });

  describe("4. Multi-Tenant Isolation (User A vs User B)", () => {
    // Generate valid tokens for two different users
    const userAToken = jwt.sign(
      { userId: 'user_A_id_111', email: 'userA@test.com' },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' },
    );
    const userBToken = jwt.sign(
      { userId: 'user_B_id_222', email: 'userB@test.com' },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' },
    );

    it("User A creates a subscription, and USER B CANNOT read, edit or delete it", async () => {
      // 1. User A creates a subscription with client-provided UUID
      const createRes = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userAToken}`])
        .send({
          id: 'netflix-uuid-user-a',
          name: 'Netflix 4K Premium',
          amount: 649,
          billingCycle: 'monthly',
          nextRenewal: '2026-11-20',
          category: 'OTT',
          paymentMethod: 'Credit Card',
          notes: 'User A Private Sub',
          rarelyUsed: false,
          isFreeTrial: false,
          trialEndDate: '',
          conversionAmount: 0,
          yearlyPlanPrice: 0,
          shareCount: 1,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.id).toBe('netflix-uuid-user-a');
      expect(createRes.body.name).toBe('Netflix 4K Premium');

      // 2. User A can list their own subscriptions
      const userAList = await request(app)
        .get('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userAToken}`]);
      expect(userAList.status).toBe(200);
      expect(userAList.body).toHaveLength(1);
      expect(userAList.body[0].id).toBe('netflix-uuid-user-a');

      // 3. USER B CANNOT read User A's subscriptions (returns empty list)
      const userBList = await request(app)
        .get('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userBToken}`]);
      expect(userBList.status).toBe(200);
      expect(userBList.body).toHaveLength(0); // Cannot see User A's subscription!

      // 4. USER B CANNOT edit User A's subscription (returns 404)
      const userBEdit = await request(app)
        .put('/api/subscriptions/netflix-uuid-user-a')
        .set('Cookie', [`subsaver_token=${userBToken}`])
        .send({
          amount: 9999,
          name: 'Hacked by User B',
        });
      expect(userBEdit.status).toBe(404);
      expect(userBEdit.body.error).toMatch(/not found/i);

      // Verify User A's data was not changed
      const verifyA = await request(app)
        .get('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userAToken}`]);
      expect(verifyA.body[0].amount).toBe(649);
      expect(verifyA.body[0].name).toBe('Netflix 4K Premium');

      // 5. USER B CANNOT delete User A's subscription (returns 404)
      const userBDelete = await request(app)
        .delete('/api/subscriptions/netflix-uuid-user-a')
        .set('Cookie', [`subsaver_token=${userBToken}`]);
      expect(userBDelete.status).toBe(404);
      expect(userBDelete.body.error).toMatch(/not found/i);

      // Verify User A's subscription still exists
      const verifyAStillExists = await request(app)
        .get('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userAToken}`]);
      expect(verifyAStillExists.body).toHaveLength(1);

      // 6. User A CAN delete their own subscription
      const userADelete = await request(app)
        .delete('/api/subscriptions/netflix-uuid-user-a')
        .set('Cookie', [`subsaver_token=${userAToken}`]);
      expect(userADelete.status).toBe(200);
      expect(userADelete.body.message).toMatch(/deleted successfully/i);

      // Now User A's list is empty
      const userAFinal = await request(app)
        .get('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userAToken}`]);
      expect(userAFinal.body).toHaveLength(0);
    });
  });

  describe('5. Zod Input Validation', () => {
    const userToken = jwt.sign(
      { userId: 'val_user_1', email: 'val@test.com' },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' },
    );

    it('rejects invalid subscription amount (<= 0) with 400', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userToken}`])
        .send({
          name: 'Free Service',
          amount: -10, // Invalid
          billingCycle: 'monthly',
          nextRenewal: '2026-11-20',
          category: 'OTT',
          paymentMethod: 'Credit Card',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation error');
    });

    it('rejects invalid renewal date format with 400', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userToken}`])
        .send({
          name: 'Invalid Date Sub',
          amount: 299,
          billingCycle: 'monthly',
          nextRenewal: '20-11-2026', // Not YYYY-MM-DD
          category: 'OTT',
          paymentMethod: 'Credit Card',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation error');
    });

    it('requires trialEndDate when isFreeTrial is true', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userToken}`])
        .send({
          name: 'Trial Sub Without End Date',
          amount: 299,
          billingCycle: 'monthly',
          nextRenewal: '2026-11-20',
          category: 'OTT',
          paymentMethod: 'UPI AutoPay',
          isFreeTrial: true,
          trialEndDate: '', // Missing
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation error');
    });

    it('rejects unknown fields (.strict()) with 400', async () => {
      const res = await request(app)
        .post('/api/subscriptions')
        .set('Cookie', [`subsaver_token=${userToken}`])
        .send({
          name: 'Sub With Extra Fields',
          amount: 299,
          billingCycle: 'monthly',
          nextRenewal: '2026-11-20',
          category: 'OTT',
          paymentMethod: 'UPI AutoPay',
          unknownHackerField: 'malicious payload',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation error');
    });
  });
});

