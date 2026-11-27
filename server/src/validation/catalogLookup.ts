import { z } from 'zod';

/**
 * Strips HTML tags, script tags, and control characters from text.
 */
export function sanitizeString(text: string): string {
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();
}

/**
 * Checks whether a URL is a valid HTTPS URL.
 */
export function isValidHttpsUrl(val: string): boolean {
  try {
    const url = new URL(val);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Normalizes any query string to a lowercase hyphenated slug key.
 * e.g. "Amazon Prime" -> "amazon-prime"
 */
export function normalizeCatalogKey(query: string): string {
  return query
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Prompt injection patterns to guard against in untrusted model responses
const promptInjectionRegex = /ignore\s+(?:all|previous)\s+instructions/i;

function assertSafeText(val: string, ctx: z.RefinementCtx, fieldName: string): void {
  if (promptInjectionRegex.test(val)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Prompt injection pattern detected in ${fieldName}`,
    });
  }
}

// ── Query Schemas ────────────────────────────────────────────────────────

export const catalogLookupQuerySchema = z
  .object({
    query: z
      .string()
      .trim()
      .min(2, 'Query must be at least 2 characters')
      .max(60, 'Query cannot exceed 60 characters')
      .regex(
        /^[a-zA-Z0-9\s.,'’"()\-+&/]+$/,
        'Query contains invalid characters. Use letters, numbers, spaces, and basic punctuation only',
      ),
  })
  .strict();

export const catalogReportSchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(1, 'Key is required')
      .max(100, 'Key is too long')
      .regex(/^[a-z0-9\-]+$/, 'Key must be a valid lowercase slug'),
  })
  .strict();

export const catalogSearchQuerySchema = z.object({
  q: z.string().trim().max(60).optional(),
});

// ── Claude Output Schema ──────────────────────────────────────────────────

export const claudePlanSchema = z
  .object({
    name: z
      .string()
      .superRefine((val, ctx) => assertSafeText(val, ctx, 'plan name'))
      .transform(sanitizeString)
      .pipe(z.string().min(1, 'Plan name is required').max(100, 'Plan name too long')),
    price: z
      .union([z.number(), z.null(), z.string(), z.undefined()])
      .transform(val => {
        if (val === null || val === undefined) return null;
        if (typeof val === 'number') {
          if (!Number.isFinite(val) || val <= 0) return null;
          return val;
        }
        return null;
      })
      .pipe(z.number().positive().finite().nullable()),
    cycle: z.enum(['monthly', 'quarterly', 'yearly']),
    notes: z
      .string()
      .nullable()
      .optional()
      .superRefine((val, ctx) => {
        if (val) assertSafeText(val, ctx, 'plan notes');
      })
      .transform(val => (val ? sanitizeString(val) : null))
      .pipe(z.string().max(200, 'Notes too long').nullable()),
  })
  .strict();

export const claudeFoundSchema = z
  .object({
    found: z.literal(true),
    serviceName: z
      .string()
      .superRefine((val, ctx) => assertSafeText(val, ctx, 'serviceName'))
      .transform(sanitizeString)
      .pipe(z.string().min(1, 'Service name is required').max(100, 'Service name too long')),
    category: z.enum(['OTT', 'Music', 'Cloud', 'Gym', 'Education', 'Other']),
    officialWebsite: z
      .string()
      .nullable()
      .optional()
      .transform(val => (val ? val.trim() : null))
      .refine(val => val === null || isValidHttpsUrl(val), {
        message: 'officialWebsite must be a valid https URL or null',
      }),
    plans: z.array(claudePlanSchema).max(12, 'Cannot exceed 12 plans'),
    sources: z
      .array(
        z.string().trim().refine(isValidHttpsUrl, {
          message: 'Sources must be valid https URLs',
        }),
      )
      .default([]),
    confidence: z.enum(['high', 'medium', 'low']),
  })
  .strict();

export const claudeNotFoundSchema = z
  .object({
    found: z.literal(false),
  })
  .passthrough();

export const claudeLookupResponseSchema = z.discriminatedUnion('found', [
  claudeFoundSchema,
  claudeNotFoundSchema,
]);

export type ClaudeLookupResponse = z.infer<typeof claudeLookupResponseSchema>;
export type ClaudeFoundResponse = z.infer<typeof claudeFoundSchema>;
