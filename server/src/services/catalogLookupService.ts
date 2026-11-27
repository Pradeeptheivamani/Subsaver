import { Types } from 'mongoose';
import { getCatalog } from './catalogService.js';
import { ServiceLookup, type IServiceLookup } from '../models/ServiceLookup.js';
import type { Category } from '../models/Subscription.js';
import type { CatalogService } from '../validation/catalog.js';
import { normalizeCatalogKey } from '../validation/catalogLookup.js';
import { lookupRateLimiter } from './catalogLookupRateLimiter.js';
import { fetchPlansWithClaude } from './anthropicService.js';
import { env } from '../config/env.js';

export class RateLimitError extends Error {
  public readonly statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export class BadGatewayError extends Error {
  public readonly statusCode = 502;
  constructor(message = 'Failed to retrieve valid subscription plan data from external service') {
    super(message);
    this.name = 'BadGatewayError';
  }
}

export interface CatalogItemPayload {
  slug: string;
  name: string;
  category: Category;
  pricingUrl: string | null;
  officialWebsite?: string | null;
  plans: Array<{
    planId: string;
    name: string;
    price: number | null;
    cycle: 'monthly' | 'quarterly' | 'yearly';
    notes?: string | null;
    lastVerifiedAt?: string | null;
  }>;
  sources?: string[];
  confidence?: 'high' | 'medium' | 'low';
  lookedUpAt?: Date;
  status?: 'auto' | 'invalid';
}

export interface LookupSuccessResult {
  origin: 'verified' | 'cached' | 'fresh';
  found: true;
  service: CatalogItemPayload;
}

export interface LookupNotFoundResult {
  origin: 'fresh';
  found: false;
  service: null;
}

export type LookupResult = LookupSuccessResult | LookupNotFoundResult;

export interface CatalogSuggestion {
  key: string;
  name: string;
  category: Category;
  source: 'verified' | 'cached';
  pricingUrl: string | null;
  planCount: number;
}

export function formatVerifiedService(service: CatalogService): CatalogItemPayload {
  return {
    slug: service.slug,
    name: service.name,
    category: service.category,
    pricingUrl: service.pricingUrl,
    plans: service.plans.map(p => ({
      planId: p.planId,
      name: p.name,
      price: p.price,
      cycle: p.cycle,
      notes: p.notes ?? null,
      lastVerifiedAt: p.lastVerifiedAt,
    })),
  };
}

export function formatCachedService(doc: IServiceLookup): CatalogItemPayload {
  return {
    slug: doc.key,
    name: doc.serviceName,
    category: doc.category,
    pricingUrl: doc.officialWebsite,
    officialWebsite: doc.officialWebsite,
    plans: doc.plans.map((p, idx) => ({
      planId: `${doc.key}-${p.cycle}-${idx}`,
      name: p.name,
      price: p.price,
      cycle: p.cycle,
      notes: p.notes,
    })),
    sources: doc.sources,
    confidence: doc.confidence,
    lookedUpAt: doc.lookedUpAt,
    status: doc.status,
  };
}

/**
 * Searches the verified catalog for an exact or fuzzy slug/name match.
 */
export function findVerifiedService(key: string, query?: string): CatalogService | null {
  const catalog = getCatalog();
  const normalizedKey = normalizeCatalogKey(key);
  const keyWithoutHyphens = normalizedKey.replace(/-/g, '');
  const queryLower = query ? query.trim().toLowerCase() : '';

  for (const s of catalog.services) {
    const sSlugNormalized = normalizeCatalogKey(s.slug);
    const sSlugWithoutHyphens = sSlugNormalized.replace(/-/g, '');
    const sNameLower = s.name.toLowerCase();

    if (
      sSlugNormalized === normalizedKey ||
      sSlugWithoutHyphens === keyWithoutHyphens ||
      (queryLower && (sNameLower === queryLower || sSlugNormalized === queryLower))
    ) {
      return s;
    }
  }

  return null;
}

// In-flight single-flight map to deduplicate concurrent requests for the same key
const inFlightLookups = new Map<string, Promise<LookupResult>>();

/**
 * Clears in-flight single-flight promises (useful in tests).
 */
export function clearInFlightLookups(): void {
  inFlightLookups.clear();
}

/**
 * Executes a dynamic plan lookup:
 * 1. Normalized key
 * 2. Verified catalog check (instant override)
 * 3. Cached ServiceLookup check (status: 'auto' & unexpired)
 * 4. Single-flight Claude call with 45s timeout and rate limits
 */
export async function lookupCatalogService(
  query: string,
  userId: string,
): Promise<LookupResult> {
  const key = normalizeCatalogKey(query);

  // 1. Check verified catalog first (verified override)
  const verified = findVerifiedService(key, query);
  if (verified) {
    return {
      origin: 'verified',
      found: true,
      service: formatVerifiedService(verified),
    };
  }

  // 2. Check cached ServiceLookup entries
  const cached = await ServiceLookup.findOne({
    key,
    status: 'auto',
    expiresAt: { $gt: new Date() },
  });

  if (cached) {
    return {
      origin: 'cached',
      found: true,
      service: formatCachedService(cached),
    };
  }

  // 3. Single-flight deduplication
  const existingInFlight = inFlightLookups.get(key);
  if (existingInFlight) {
    return await existingInFlight;
  }

  const lookupPromise = (async (): Promise<LookupResult> => {
    // Check per-user (10) and global (LOOKUP_DAILY_CAP) limits
    const limitCheck = lookupRateLimiter.checkAndIncrement(
      userId,
      env.LOOKUP_DAILY_CAP,
    );

    if (!limitCheck.allowed) {
      if (limitCheck.reason === 'user') {
        throw new RateLimitError('Daily lookup limit reached. You can perform up to 10 lookups per day.');
      } else {
        throw new RateLimitError('Global daily lookup limit reached. Please try again tomorrow.');
      }
    }

    let response;
    try {
      response = await fetchPlansWithClaude(query);
    } catch {
      throw new BadGatewayError();
    }

    if (!response.found) {
      return {
        origin: 'fresh',
        found: false,
        service: null,
      };
    }

    const lookedUpAt = new Date();
    const expiresAt = new Date(lookedUpAt.getTime() + 14 * 24 * 60 * 60 * 1000);

    const saved = await ServiceLookup.findOneAndUpdate(
      { key },
      {
        key,
        query,
        serviceName: response.serviceName,
        category: response.category,
        officialWebsite: response.officialWebsite ?? null,
        plans: response.plans,
        sources: response.sources,
        confidence: response.confidence,
        status: 'auto',
        lookedUpAt,
        expiresAt,
        reportCount: 0,
        reporters: [],
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    return {
      origin: 'fresh',
      found: true,
      service: formatCachedService(saved),
    };
  })().finally(() => {
    inFlightLookups.delete(key);
  });

  inFlightLookups.set(key, lookupPromise);
  return await lookupPromise;
}

/**
 * Searches suggestions (max 8) across verified catalog and cached ServiceLookup.
 */
export async function searchCatalogSuggestions(
  queryTerm: string,
): Promise<CatalogSuggestion[]> {
  const term = queryTerm.trim().toLowerCase();
  const suggestions: CatalogSuggestion[] = [];
  const seenKeys = new Set<string>();

  // 1. Verified catalog matches
  const verifiedCatalog = getCatalog();
  for (const s of verifiedCatalog.services) {
    if (
      !term ||
      s.name.toLowerCase().includes(term) ||
      s.slug.toLowerCase().includes(term)
    ) {
      suggestions.push({
        key: s.slug,
        name: s.name,
        category: s.category,
        source: 'verified',
        pricingUrl: s.pricingUrl,
        planCount: s.plans.length,
      });
      seenKeys.add(s.slug);
      if (suggestions.length >= 8) return suggestions;
    }
  }

  // 2. Cached ServiceLookup entries (only unexpired, status 'auto')
  const cachedMatches = await ServiceLookup.find({
    status: 'auto',
    expiresAt: { $gt: new Date() },
    ...(term
      ? {
          $or: [
            { serviceName: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
            { key: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
          ],
        }
      : {}),
  }).limit(8);

  for (const doc of cachedMatches) {
    if (!seenKeys.has(doc.key)) {
      suggestions.push({
        key: doc.key,
        name: doc.serviceName,
        category: doc.category,
        source: 'cached',
        pricingUrl: doc.officialWebsite,
        planCount: doc.plans.length,
      });
      seenKeys.add(doc.key);
      if (suggestions.length >= 8) break;
    }
  }

  return suggestions.slice(0, 8);
}

export type ReportResult =
  | { success: true; reportCount: number; status: 'auto' | 'invalid' }
  | { success: false; reason: 'not_found' | 'already_reported' };

/**
 * Handles reporting an incorrect price for a key.
 * One report per user per key.
 * At 3 reports, marks the entry 'invalid'.
 */
export async function reportCatalogKey(
  key: string,
  userId: string,
): Promise<ReportResult> {
  const normalizedKey = normalizeCatalogKey(key);
  const doc = await ServiceLookup.findOne({ key: normalizedKey });

  if (!doc) {
    return { success: false, reason: 'not_found' };
  }

  const userObjId = new Types.ObjectId(userId);
  const alreadyReported = doc.reporters.some(
    r => r.toString() === userId,
  );

  if (alreadyReported) {
    return { success: false, reason: 'already_reported' };
  }

  doc.reporters.push(userObjId);
  doc.reportCount += 1;

  if (doc.reportCount >= 3) {
    doc.status = 'invalid';
  }

  await doc.save();

  return {
    success: true,
    reportCount: doc.reportCount,
    status: doc.status,
  };
}
