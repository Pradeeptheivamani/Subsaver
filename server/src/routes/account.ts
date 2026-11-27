import { Router, type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Subscription } from '../models/Subscription.js';
import { deleteAccountSchema } from '../validation/auth.js';
import { requireAuth } from '../middleware/auth.js';
import { env } from '../config/env.js';

export const accountRouter = Router();

accountRouter.use(requireAuth);

/**
 * DELETE /api/account
 * Permanently deletes the authenticated user and all their subscriptions.
 * Requires confirming password for critical security.
 */
accountRouter.delete(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = deleteAccountSchema.parse(req.body);
      const userId = req.user!.userId;

      const user = await User.findById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      // Verify user's password before deletion
      const isMatch = await bcrypt.compare(validated.password, user.passwordHash);
      if (!isMatch) {
        res.status(401).json({ error: 'Invalid password' });
        return;
      }

      // Delete all subscriptions belonging to this user
      await Subscription.deleteMany({ userId });

      // Delete user profile
      await User.findByIdAndDelete(userId);

      // Clear authentication cookie
      res.clearCookie('subsaver_token', {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        path: '/',
      });

      res.status(200).json({
        message: 'Account and all associated subscriptions permanently deleted',
      });
    } catch (err) {
      next(err);
    }
  },
);

