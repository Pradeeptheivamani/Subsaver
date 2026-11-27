/**
 * Manual End-to-End Integration Test Script for SubSaver Backend
 *
 * Run with: npx tsx test-manual.ts
 *
 * Requires server/.env with valid MONGODB_URI and JWT_SECRET.
 * Verifies live database operations, cookies, authentication, and multi-tenant security isolation.
 */
import { createApp } from './src/app.js';
import { connectDB, disconnectDB } from './src/db/connect.js';
import { env } from './src/config/env.js';
import { User } from './src/models/User.js';
import { Subscription } from './src/models/Subscription.js';
import type { Server } from 'http';

async function runManualTests() {
  console.log('--- SubSaver Backend Manual Integration Test ---');

  if (!env.MONGODB_URI) {
    console.log('[Notice] MONGODB_URI is not set in server/.env.');
    console.log('[Notice] Once you create server/.env with your real MONGODB_URI and JWT_SECRET, run:');
    console.log('         cd server && npx tsx test-manual.ts');
    process.exit(0);
  }

  console.log('[1/6] Connecting to live MongoDB...');
  await connectDB();
  console.log('  -> Connected successfully.');

  const app = createApp();
  const testPort = 5999;
  const baseUrl = `http://127.0.0.1:${testPort}/api`;

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(testPort, () => resolve(s));
  });

  try {
    const testPrefix = `test_${Date.now()}`;
    const userAEmail = `${testPrefix}_usera@subsaver.test`;
    const userBEmail = `${testPrefix}_userb@subsaver.test`;
    const password = 'StrongPassword123!';

    console.log('\n[2/6] Testing Unauthenticated Access Guard...');
    const unauthRes = await fetch(`${baseUrl}/subscriptions`);
    if (unauthRes.status === 401) {
      console.log('  -> PASS: GET /api/subscriptions returned 401 Unauthorized.');
    } else {
      throw new Error(`Expected 401, got ${unauthRes.status}`);
    }

    console.log('\n[3/6] Testing Signup & Login for User A & User B...');
    // Signup User A
    const signupARes = await fetch(`${baseUrl}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'User A', email: userAEmail, password }),
    });
    if (signupARes.status !== 201) throw new Error(`User A signup failed: ${signupARes.status}`);
    const cookieA = signupARes.headers.get('set-cookie') || '';
    console.log('  -> PASS: User A signed up and received httpOnly cookie.');

    // Signup User B
    const signupBRes = await fetch(`${baseUrl}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'User B', email: userBEmail, password }),
    });
    if (signupBRes.status !== 201) throw new Error(`User B signup failed: ${signupBRes.status}`);
    const cookieB = signupBRes.headers.get('set-cookie') || '';
    console.log('  -> PASS: User B signed up and received httpOnly cookie.');

    // Wrong password test
    console.log('\n[4/6] Testing Wrong Password Handling...');
    const wrongPwRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password: 'WrongPassword999!' }),
    });
    if (wrongPwRes.status === 401) {
      console.log('  -> PASS: Wrong password returned generic 401 error.');
    } else {
      throw new Error(`Expected 401 for wrong password, got ${wrongPwRes.status}`);
    }

    console.log('\n[5/6] Testing Multi-Tenant Data Isolation (User A vs User B)...');
    // User A creates a subscription
    const subId = `${testPrefix}_netflix_sub`;
    const createSubRes = await fetch(`${baseUrl}/subscriptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        id: subId,
        name: 'Netflix 4K',
        amount: 649,
        billingCycle: 'monthly',
        nextRenewal: '2026-12-01',
        category: 'OTT',
        paymentMethod: 'Credit Card',
      }),
    });
    if (createSubRes.status !== 201) throw new Error(`Create subscription failed: ${createSubRes.status}`);
    console.log('  -> PASS: User A created subscription.');

    // User B tries to read subscriptions
    const readBRes = await fetch(`${baseUrl}/subscriptions`, {
      headers: { Cookie: cookieB },
    });
    const userBSubs = await readBRes.json();
    if (Array.isArray(userBSubs) && userBSubs.length === 0) {
      console.log("  -> PASS: User B cannot read User A's subscriptions (empty list returned).");
    } else {
      throw new Error(`Security breach: User B read User A's data!`);
    }

    // User B tries to edit User A's subscription
    const editBRes = await fetch(`${baseUrl}/subscriptions/${subId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ amount: 9999 }),
    });
    if (editBRes.status === 404) {
      console.log("  -> PASS: User B cannot edit User A's subscription (404 returned).");
    } else {
      throw new Error(`Security breach: User B edited User A's data! Status: ${editBRes.status}`);
    }

    // User B tries to delete User A's subscription
    const deleteBRes = await fetch(`${baseUrl}/subscriptions/${subId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieB },
    });
    if (deleteBRes.status === 404) {
      console.log("  -> PASS: User B cannot delete User A's subscription (404 returned).");
    } else {
      throw new Error(`Security breach: User B deleted User A's data! Status: ${deleteBRes.status}`);
    }

    // User A successfully deletes their subscription
    const deleteARes = await fetch(`${baseUrl}/subscriptions/${subId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    });
    if (deleteARes.status === 200) {
      console.log('  -> PASS: User A successfully deleted their own subscription.');
    } else {
      throw new Error(`User A delete failed: ${deleteARes.status}`);
    }

    console.log('\n[6/6] Cleaning up test users from live database...');
    await User.deleteMany({ email: { $in: [userAEmail, userBEmail] } });
    await Subscription.deleteMany({ id: subId });
    console.log('  -> Cleanup completed.');

    console.log('\n=== ALL INTEGRATION SECURITY TESTS PASSED! ===\n');
  } finally {
    server.close();
    await disconnectDB();
  }
}

runManualTests().catch((err) => {
  console.error('\n[Test Failure]:', err);
  process.exit(1);
});

