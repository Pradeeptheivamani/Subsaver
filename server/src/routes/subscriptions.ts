import { Router, type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { Subscription } from '../models/Subscription.js';
import {
  createSubscriptionSchema,
  updateSubscriptionSchema,
  bulkSubscriptionsSchema,
} from '../validation/subscription.js';
import { requireAuth } from '../middleware/auth.js';
import { handleSubscriptionAdded } from '../email/subscriptionAddedService.js';
import { resolveBrandLogo } from '../services/brandLogoService.js';

export const subscriptionsRouter = Router();

// Apply requireAuth to all subscription routes
subscriptionsRouter.use(requireAuth);

/**
 * GET /api/subscriptions
 * Fetches all subscriptions belonging exclusively to the authenticated user.
 */
subscriptionsRouter.get(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const subs = await Subscription.find({ userId }).sort({ nextRenewal: 1, createdAt: -1 });

      res.status(200).json(subs.map(s => s.toJSON()));
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/subscriptions
 * Creates a new subscription for the authenticated user, accepting client id if provided.
 */
subscriptionsRouter.post(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = createSubscriptionSchema.parse(req.body);
      const userId = req.user!.userId;

      // Use client ID or generate a new UUID
      const id = validated.id || crypto.randomUUID();

      // Check if subscription with this ID already exists for this user
      const existing = await Subscription.findOne({ userId, id });
      if (existing) {
        res.status(409).json({
          error: `Subscription with id "${id}" already exists for this account`,
        });
        return;
      }

      // Auto-resolve brand logo if not provided by client
      const logoUrl = validated.logoUrl || resolveBrandLogo(validated.name).logoUrl;

      // Explicitly bind to authenticated userId; ignore any client-sent userId
      const sub = await Subscription.create({
        ...validated,
        logoUrl,
        id,
        userId,
      });

      res.status(201).json(sub.toJSON());

      // Fire-and-forget subscription-added email (failure must NEVER fail or delay the response)
      handleSubscriptionAdded(userId, sub).catch((err: unknown) => {
        const errType = err instanceof Error ? err.name : 'UnknownError';
        console.error(`[SubscriptionAdded] Failed to process added email (${errType})`);
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/subscriptions/:id
 * Updates an existing subscription belonging to the authenticated user.
 */
subscriptionsRouter.put(
  '/:id',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = updateSubscriptionSchema.parse(req.body);
      const userId = req.user!.userId;
      const { id } = req.params;

      const sub = await Subscription.findOne({ userId, id });
      if (!sub) {
        res.status(404).json({ error: 'Subscription not found' });
        return;
      }

      // Apply updates (prevent changing userId or id)
      if (validated.name && !validated.logoUrl && !sub.logoUrl) {
        validated.logoUrl = resolveBrandLogo(validated.name).logoUrl;
      }
      Object.assign(sub, validated);
      await sub.save();

      res.status(200).json(sub.toJSON());
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/subscriptions/:id
 * Deletes a subscription belonging to the authenticated user.
 */
subscriptionsRouter.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const { id } = req.params;

      const deleted = await Subscription.findOneAndDelete({ userId, id });
      if (!deleted) {
        res.status(404).json({ error: 'Subscription not found' });
        return;
      }

      res.status(200).json({
        message: 'Subscription deleted successfully',
        id,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/subscriptions/bulk
 * Imports/upserts multiple subscriptions (up to 500) for the authenticated user.
 */
subscriptionsRouter.post(
  '/bulk',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = bulkSubscriptionsSchema.parse(req.body);
      const userId = req.user!.userId;

      if (validated.subscriptions.length === 0) {
        res.status(200).json({ count: 0, message: 'No subscriptions to import' });
        return;
      }

      const userObjectId = new Types.ObjectId(userId);

      const operations = validated.subscriptions.map(item => {
        const id = item.id || crypto.randomUUID();
        const logoUrl = item.logoUrl || resolveBrandLogo(item.name).logoUrl;
        return {
          updateOne: {
            filter: { userId: userObjectId, id },
            update: {
              $set: {
                ...item,
                logoUrl,
                id,
                userId: userObjectId,
              },
            },
            upsert: true,
          },
        };
      });

      const result = await Subscription.bulkWrite(operations);

      res.status(200).json({
        count: (result.upsertedCount || 0) + (result.modifiedCount || 0),
        message: 'Subscriptions imported successfully',
      });
    } catch (err) {
      next(err);
    }
  },
);
