import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 */
function isValidCalendarDate(dateStr: string): boolean {
  if (!dateRegex.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12) return false;
  if (d < 1 || d > 31) return false;
  const dateObj = new Date(Date.UTC(y, m - 1, d));
  return (
    dateObj.getUTCFullYear() === y &&
    dateObj.getUTCMonth() === m - 1 &&
    dateObj.getUTCDate() === d
  );
}

export const catalogPlanSchema = z
  .object({
    planId: z.string().trim().min(1, 'planId is required'),
    name: z.string().trim().min(1, 'plan name is required'),
    price: z.number().positive('price must be positive if specified').nullable(),
    cycle: z.enum(['monthly', 'yearly'], {
      errorMap: () => ({ message: 'cycle must be "monthly" or "yearly"' }),
    }),
    notes: z.string().optional(),
    lastVerifiedAt: z
      .string()
      .nullable()
      .refine(val => val === null || isValidCalendarDate(val), {
        message: 'lastVerifiedAt must be null or a valid YYYY-MM-DD calendar date',
      }),
  })
  .strict();

export const catalogServiceSchema = z
  .object({
    slug: z.string().trim().min(1, 'service slug is required'),
    name: z.string().trim().min(1, 'service name is required'),
    category: z.enum(['OTT', 'Music', 'Cloud', 'Gym', 'Education', 'Other'], {
      errorMap: () => ({ message: 'Invalid category. Must be one of OTT, Music, Cloud, Gym, Education, Other' }),
    }),
    pricingUrl: z.string().url('pricingUrl must be a valid URL or null').nullable(),
    plans: z.array(catalogPlanSchema).min(1, 'Each service must define at least one plan'),
  })
  .strict();

export const catalogSchema = z
  .object({
    services: z.array(catalogServiceSchema).min(1, 'Catalog must contain at least one service'),
  })
  .strict()
  .superRefine((data, ctx) => {
    // 1. Check duplicate service slugs
    const slugSet = new Set<string>();
    for (let i = 0; i < data.services.length; i++) {
      const s = data.services[i];
      if (slugSet.has(s.slug)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate service slug: "${s.slug}"`,
          path: ['services', i, 'slug'],
        });
      }
      slugSet.add(s.slug);
    }

    // 2. Check duplicate planIds across services
    const planIdSet = new Set<string>();
    for (let i = 0; i < data.services.length; i++) {
      const s = data.services[i];
      for (let j = 0; j < s.plans.length; j++) {
        const p = s.plans[j];
        if (planIdSet.has(p.planId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Duplicate planId: "${p.planId}" in service "${s.slug}"`,
            path: ['services', i, 'plans', j, 'planId'],
          });
        }
        planIdSet.add(p.planId);
      }
    }
  });

export type CatalogPlan = z.infer<typeof catalogPlanSchema>;
export type CatalogService = z.infer<typeof catalogServiceSchema>;
export type Catalog = z.infer<typeof catalogSchema>;
