import { Router, type Request, type Response, type NextFunction } from 'express';
import { getCatalog } from '../services/catalogService.js';
import { requireAuth } from '../middleware/auth.js';
import { catalogApiRateLimiter } from '../middleware/rateLimiter.js';
import {
  catalogLookupQuerySchema,
  catalogReportSchema,
  catalogSearchQuerySchema,
} from '../validation/catalogLookup.js';
import {
  lookupCatalogService,
  searchCatalogSuggestions,
  reportCatalogKey,
  RateLimitError,
  BadGatewayError,
} from '../services/catalogLookupService.js';
import { resolveBrandLogo } from '../services/brandLogoService.js';

export const catalogRouter = Router();

/**
 * GET /api/catalog
 * Public endpoint returning the verified service and plan catalog.
 * Cacheable with short Cache-Control header.
 */
catalogRouter.get('/', (_req: Request, res: Response): void => {
  res.set('Cache-Control', 'public, max-age=300');
  const catalog = getCatalog();
  res.status(200).json(catalog);
});

/**
 * GET /api/catalog/logo?name=&domain=
 * Dynamic logo resolver endpoint.
 * Returns { brand, domain, logoUrl, candidateUrls }
 */
catalogRouter.get('/logo', (req: Request, res: Response): void => {
  const name = String(req.query.name || req.query.query || req.query.q || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Name or query parameter is required' });
    return;
  }
  res.set('Cache-Control', 'public, max-age=86400');
  const result = resolveBrandLogo(name);
  res.status(200).json(result);
});

/**
 * GET /api/catalog/search?q=
 * Authenticated endpoint returning suggestions (max 8) across verified catalog and cached lookups.
 */
catalogRouter.get(
  '/search',
  requireAuth,
  catalogApiRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { q = '' } = catalogSearchQuerySchema.parse(req.query);
      const suggestions = await searchCatalogSuggestions(q);
      res.status(200).json({ suggestions });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/catalog/lookup
 * Authenticated endpoint performing dynamic catalog lookup.
 * Single-flight, rate-limited per user (10/day) and globally (LOOKUP_DAILY_CAP).
 */
catalogRouter.post(
  '/lookup',
  requireAuth,
  catalogApiRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { query } = catalogLookupQuerySchema.parse(req.body);
      const userId = req.user!.userId;

      const result = await lookupCatalogService(query, userId);
      res.status(200).json(result);
    } catch (err: unknown) {
      if (err instanceof RateLimitError) {
        res.status(429).json({ error: err.message });
        return;
      }
      if (err instanceof BadGatewayError) {
        res.status(502).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

/**
 * POST /api/catalog/report
 * Authenticated endpoint to report incorrect pricing.
 * One report per user per key; marks entry 'invalid' after 3 reports.
 */
catalogRouter.post(
  '/report',
  requireAuth,
  catalogApiRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { key } = catalogReportSchema.parse(req.body);
      const userId = req.user!.userId;

      const result = await reportCatalogKey(key, userId);

      if (!result.success) {
        if (result.reason === 'not_found') {
          res.status(404).json({ error: 'Service not found in dynamic catalog' });
          return;
        }
        res.status(409).json({ error: 'You have already reported this service' });
        return;
      }

      res.status(200).json({
        message: 'Report submitted successfully',
        reportCount: result.reportCount,
        status: result.status,
      });
    } catch (err) {
      next(err);
    }
  },
);
