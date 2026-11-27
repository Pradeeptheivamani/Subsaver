import type { Subscription } from '../types';
import { formatINR } from './formatCurrency';

export interface PlanOptimizerResult {
  fullPrice: number;
  monthlyEquivalent: number;
  annualMonthlyCost: number;
  yearlyPlanPrice: number;
  savings: number; // positive = yearly saves, negative = monthly cheaper
  status: 'yearly-saves' | 'monthly-cheaper' | 'same-price';
  message: string;
}

/**
 * Calculates plan optimizer comparison for a subscription.
 * Compares 12 x monthly-equivalent of the FULL post-trial price against yearlyPlanPrice.
 * If yearlyPlanPrice is not provided or <= 0, returns null.
 */
export function calculatePlanOptimizer(sub: {
  amount: number;
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
  isFreeTrial?: boolean;
  conversionAmount?: number;
  yearlyPlanPrice?: number;
}): PlanOptimizerResult | null {
  const yearlyPrice = sub.yearlyPlanPrice ?? 0;
  if (yearlyPrice <= 0) return null;

  // Use full post-trial price if it's a free trial with conversionAmount set
  const fullPrice = sub.isFreeTrial && sub.conversionAmount && sub.conversionAmount > 0
    ? sub.conversionAmount
    : sub.amount;

  let monthlyEquivalent = fullPrice;
  if (sub.billingCycle === 'quarterly') {
    monthlyEquivalent = fullPrice / 3;
  } else if (sub.billingCycle === 'yearly') {
    monthlyEquivalent = fullPrice / 12;
  }

  const annualMonthlyCost = Math.round(monthlyEquivalent * 12);
  const savings = annualMonthlyCost - yearlyPrice;

  if (savings > 0) {
    return {
      fullPrice,
      monthlyEquivalent,
      annualMonthlyCost,
      yearlyPlanPrice: yearlyPrice,
      savings,
      status: 'yearly-saves',
      message: `Yearly saves ${formatINR(savings)}`,
    };
  }

  if (savings < 0) {
    const diff = Math.abs(savings);
    return {
      fullPrice,
      monthlyEquivalent,
      annualMonthlyCost,
      yearlyPlanPrice: yearlyPrice,
      savings,
      status: 'monthly-cheaper',
      message: `Monthly is cheaper by ${formatINR(diff)}`,
    };
  }

  return {
    fullPrice,
    monthlyEquivalent,
    annualMonthlyCost,
    yearlyPlanPrice: yearlyPrice,
    savings: 0,
    status: 'same-price',
    message: 'Same price',
  };
}

/** Calculate cost per person from shareCount (default 1). */
export function getCostPerPerson(sub: Subscription): { monthly: number; cycle: number } {
  const shares = Math.max(1, sub.shareCount || 1);
  const cycle = Math.round(sub.amount / shares);
  let monthlyEquivalent = sub.amount;
  if (sub.billingCycle === 'quarterly') {
    monthlyEquivalent = sub.amount / 3;
  } else if (sub.billingCycle === 'yearly') {
    monthlyEquivalent = sub.amount / 12;
  }
  const monthly = Math.round(monthlyEquivalent / shares);
  return { monthly, cycle };
}

