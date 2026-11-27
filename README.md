# SubSaver

**Stop surprise subscription charges.** A private, client-side recurring subscription and UPI AutoPay tracker designed specifically for Indian users.

---

## 🔒 100% Private & Local-Only

SubSaver requires **no bank logins**, **no account creation**, and **no network connectivity**. All subscription records, budget thresholds, and preferences are stored exclusively on your device inside `localStorage` under `subsaver:v1`.

- Zero external tracking or analytics.
- No scraping of bank SMS or UPI credentials.
- Works entirely offline.
- Complete data ownership with one-click CSV and RFC 5545 `.ics` calendar export.

---

## 🚀 Features

- **Dashboard**: Greeting, KPI spend metrics, monthly budget progress with inline adjuster, upcoming renewals (next 7 days), active free trials alert banner, top 3 spenders, and category breakdown bars.
- **Subscriptions Manager**: Name search, category, billing cycle, payment method, and trial/rarely-used filtering. Grid and list views with quick actions (edit, delete with undo toast, mark as rarely used).
- **Interactive Calendar**: Month grid highlighting renewal dates, dots, and amounts per day with month-end rollover safety (e.g., Jan 31 → Feb 28 → Mar 31).
- **Spending Insights**:
  - 12-month projected spend bar chart powered by Recharts.
  - Category donut breakdown.
  - Average cost per day and cost per week metrics.
  - Rarely-used subscription savings calculator.
  - **Plan Optimizer**: Evaluates 12 months of monthly renewals vs. annual plan pricing (`savings = (12 * monthlyEquivalent) - yearlyPlanPrice`).
  - Family & Shared plan split cost per person (`shareCount`).
- **Right-Side Add/Edit Drawer**:
  - Full-screen sheet on mobile, slide-over drawer on desktop.
  - Focus trap and Esc key support.
  - Quick-add preset chips for popular Indian services (Netflix, Amazon Prime, JioHotstar, Spotify, YouTube Premium, SonyLIV, Zee5, Apple One, Google One).
  - Free trial tracking with auto-charge warnings for UPI AutoPay and credit cards.
- **Settings & Data Management**:
  - Light, Dark, and System theme modes.
  - Reminder lead time (1, 2, 3, or 7 days).
  - Optional browser notifications for open tabs.
  - RFC 4180 compliant CSV export and import with row validation.
  - RFC 5545 compliant `.ics` calendar file export with UTF-8 folding at 75 octets without splitting multi-byte characters or escape sequences.
  - Permanent data reset with confirmation.

---

## 🛠️ Tech Stack

- **Framework**: React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`, `@import "tailwindcss";`, `@custom-variant dark`)
- **Icons**: Lucide React
- **Charts**: Recharts
- **Routing**: React Router DOM v7
- **Testing**: Vitest

---

## 💻 Commands

### 1. Install Dependencies
```bash
npm install
```

### 2. Development Server
```bash
npm run dev
```

### 3. Run Test Suite
```bash
npm run test
```

### 4. Production Build & Typecheck
```bash
npm run build
```

---

## 💻 Running the Application (Full-Stack)

SubSaver features an Express + TypeScript + Mongoose backend (`server/`) and a React 19 + Vite frontend (`src/`).

### 1. Start the Backend API Server
```bash
cd server
npm run dev
```
The backend starts on `http://localhost:4000`, connecting to MongoDB and listening for API requests with httpOnly JWT cookies.

### 2. Start the Frontend Development Server
In a separate terminal at the project root:
```bash
npm run dev
```
The frontend starts on `http://localhost:5173`. Vite automatically proxies `/api` requests to `http://localhost:4000`.

### 3. Verification & Testing Commands
- **Frontend Typecheck & Build**: `npm run build` (or `npx tsc -b`)
- **Frontend Test Suite**: `npm run test`
- **Backend Typecheck**: `npm --prefix server run typecheck`
- **Backend Test Suite**: `npm --prefix server run test`

---

## 🔒 Security & Architecture

- **Backend Architecture (`server/`)**:
  - Node.js + Express + TypeScript (executed with `tsx`)
  - MongoDB + Mongoose with compound unique indexes (`userId` + `id`) ensuring multi-tenant data isolation.
  - Authentication with bcryptjs (cost 12) and JWT stored in `httpOnly`, `SameSite: 'Lax'` cookies (zero tokens in `localStorage`).
  - Strict Zod schema validation on all inputs.
  - Rate limiting via `express-rate-limit` on authentication endpoints.
  - Security headers via `helmet` and strict CORS credentials.
- **Frontend Integration (`src/`)**:
  - Vite dev server proxies `/api` to `http://localhost:4000` for same-origin cookie management.
  - Typed client (`src/api/client.ts`) with automatic 401 redirection to `/login`.
  - Repository pattern (`src/data/subscriptionsRepo.ts`) using `ApiRepo`.
  - Optimistic updates with rollback and error toasts on mutation failures.
  - First-login migration dialog importing local device data into the user account via `/api/subscriptions/bulk`.
  Guards `/app` and all nested child routes (`/app/subscriptions`, `/app/calendar`, `/app/insights`, `/app/settings`). Unauthenticated requests are gracefully redirected to `/login` preserving target location state.
- **Demo Mode Notice**:
  The login and signup UI displays a prominent `"Demo login: no real account"` notice until live backend services are connected.

