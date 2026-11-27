// ── Subscription type definition ──
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';
export type Category = 'OTT' | 'Music' | 'Cloud' | 'Gym' | 'Education' | 'Other';
export type PaymentMethod = 'UPI AutoPay' | 'Credit Card' | 'Debit Card' | 'Direct';

export interface Subscription {
  id: string;
  name: string;
  amount: number; // in INR
  billingCycle: BillingCycle;
  nextRenewal: string; // YYYY-MM-DD local date string
  category: Category;
  paymentMethod: PaymentMethod;
  notes: string;
  rarelyUsed: boolean;
  // Trial support
  isFreeTrial: boolean;
  trialEndDate: string; // YYYY-MM-DD local date string (= first charge date)
  conversionAmount: number; // price after trial ends (0 if not set)
  // Optimiser fields
  yearlyPlanPrice: number; // optional yearly price (0 = not set)
  shareCount: number; // number of people sharing (min 1, default 1)
  // Dynamic brand logo URL
  logoUrl?: string;
}

// ── Form data (before id is generated) ──
export type SubscriptionDraft = Omit<Subscription, 'id'>;

// ── Filter / sort types ──
export type SortKey = 'nextRenewal' | 'priceHighLow' | 'name';
export type StatusFilter = 'all' | 'trial' | 'rarelyUsed';
export type ViewMode = 'grid' | 'list';

export type ReminderLeadDays = 1 | 2 | 3 | 7;
