import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createSubscriptionSchema = z
  .object({
    id: z.string().trim().min(1, 'Client ID is required').optional(),
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long'),
    amount: z.number().positive('Amount must be greater than 0'),
    billingCycle: z.enum(['monthly', 'quarterly', 'yearly'], {
      errorMap: () => ({ message: 'billingCycle must be monthly, quarterly, or yearly' }),
    }),
    nextRenewal: z
      .string()
      .regex(dateRegex, 'nextRenewal must be in valid YYYY-MM-DD format'),
    category: z.enum(['OTT', 'Music', 'Cloud', 'Gym', 'Education', 'Other'], {
      errorMap: () => ({ message: 'Invalid subscription category' }),
    }),
    paymentMethod: z.enum(['UPI AutoPay', 'Credit Card', 'Debit Card', 'Direct', 'Other'], {
      errorMap: () => ({ message: 'Invalid payment method' }),
    }),
    notes: z.string().default(''),
    rarelyUsed: z.boolean().default(false),
    isFreeTrial: z.boolean().default(false),
    trialEndDate: z.string().default(''),
    conversionAmount: z.number().nonnegative('Conversion amount must be >= 0').default(0),
    yearlyPlanPrice: z.number().nonnegative('Yearly plan price must be >= 0').default(0),
    shareCount: z.number().int('Share count must be a whole number').min(1, 'Share count must be >= 1').default(1),
    logoUrl: z.string().trim().optional(),
    catalogServiceSlug: z.string().trim().min(1).optional(),
    catalogPlanId: z.string().trim().min(1).optional(),
    planName: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .refine(
    data => {
      if (data.isFreeTrial) {
        return Boolean(data.trialEndDate && dateRegex.test(data.trialEndDate));
      }
      return true;
    },
    {
      message: 'trialEndDate is required and must be valid YYYY-MM-DD when isFreeTrial is true',
      path: ['trialEndDate'],
    },
  );

export const updateSubscriptionSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long').optional(),
    amount: z.number().positive('Amount must be greater than 0').optional(),
    billingCycle: z.enum(['monthly', 'quarterly', 'yearly']).optional(),
    nextRenewal: z.string().regex(dateRegex, 'nextRenewal must be in valid YYYY-MM-DD format').optional(),
    category: z.enum(['OTT', 'Music', 'Cloud', 'Gym', 'Education', 'Other']).optional(),
    paymentMethod: z.enum(['UPI AutoPay', 'Credit Card', 'Debit Card', 'Direct', 'Other']).optional(),
    notes: z.string().optional(),
    rarelyUsed: z.boolean().optional(),
    isFreeTrial: z.boolean().optional(),
    trialEndDate: z.string().optional(),
    conversionAmount: z.number().nonnegative().optional(),
    yearlyPlanPrice: z.number().nonnegative().optional(),
    shareCount: z.number().int().min(1).optional(),
    logoUrl: z.string().trim().optional(),
    catalogServiceSlug: z.string().trim().min(1).optional(),
    catalogPlanId: z.string().trim().min(1).optional(),
    planName: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .refine(
    data => {
      if (data.isFreeTrial === true) {
        return Boolean(data.trialEndDate && dateRegex.test(data.trialEndDate));
      }
      return true;
    },
    {
      message: 'trialEndDate is required and must be valid YYYY-MM-DD when isFreeTrial is true',
      path: ['trialEndDate'],
    },
  );

export const bulkSubscriptionsSchema = z
  .object({
    subscriptions: z
      .array(createSubscriptionSchema)
      .min(1, 'At least one subscription is required')
      .max(500, 'Cannot bulk import more than 500 subscriptions at once'),
  })
  .strict();

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
export type BulkSubscriptionsInput = z.infer<typeof bulkSubscriptionsSchema>;

